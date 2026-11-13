"""Workspace environment platform core.

Responsibilities
----------------
- Flavor & course plan catalog (prices in cents/minute).
- Pluggable provider adapters. The platform is designed to rent cloud
  capacity (Tencent / Huawei / Aliyun), NOT to self-host servers:
  * LocalProvider  - dev/simulation driver so the whole admin flow is
                     testable without cloud credentials.
  * CloudProvider  - production skeleton: wiring points to the cloud SDK
                     are marked with `# cloud:` comments. Enabling it only
                     requires credentials + the vendor adapter calls.
- Quota & billing: baseline minutes per course + admin top-ups; cost is
  accrued every scheduler tick at the flavor rate into the ledger.
- Idle suspension (default 15 min), daily force recycle, capacity queueing
  so learners get a "queued" state instead of a failed start (success-rate
  friendly under load), and cost alert rules.
"""

from __future__ import annotations

import os
import secrets
import threading
import time
from datetime import datetime, timedelta
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import User
from app.models_workspaces import (
    CostAlertEvent,
    CostAlertRule,
    VendorKind,
    Workspace,
    WorkspaceLedger,
    WorkspacePool,
    WorkspaceQuotaGrant,
    WsStatus,
)

# ---------------------------------------------------------------------------
# Runtime configuration (env-overridable, no codex-touched files involved)
# ---------------------------------------------------------------------------


def _env_int(name: str, default: int) -> int:
    try:
        return int(os.environ.get(name, str(default)))
    except (TypeError, ValueError):
        return default


TICK_SECONDS = _env_int("WS_TICK_SECONDS", 60)
IDLE_TIMEOUT_MINUTES = _env_int("WS_IDLE_TIMEOUT_MINUTES", 15)
RECYCLE_HOUR = _env_int("WS_RECYCLE_HOUR", 7)  # 07:00 daily force recycle
PROVIDER = os.environ.get("WS_PROVIDER", "local")  # local|tencent|huawei|aliyun

# Capacity defaults (first cohort <= 20 learners).
#
# IMPORTANT: pool limit is a concurrency GATE, not a reserved capacity — no
# cloud instance is pre-purchased, so a larger gate costs nothing. The real
# cost ceiling comes from per-course quota (e.g. 480 min) and the idle/force
# reclaim rules. For a 20-learner class the worst-case GPU bill is bounded:
#   20 cards x 8 h x ~1.8 CNY/h = ~288 CNY per batch.
# So set the gate high enough that learners never queue; the actual ceiling
# becomes the cloud account's GPU quota (request it when opening the class).
DEFAULT_POOL_LIMITS = {
    "cpu": 0,        # 0 = unlimited
    "nvidia": _env_int("WS_NVIDIA_CAPACITY", 20),
    "ascend": _env_int("WS_ASCEND_CAPACITY", 6),
}
MAX_QUEUED = _env_int("WS_MAX_QUEUED", 40)

# ---------------------------------------------------------------------------
# Flavor catalog (prices in cents per minute; CPU is free)
# ---------------------------------------------------------------------------

FLAVORS: dict[str, dict[str, Any]] = {
    "a1.cpu.small": {
        "name": "CPU 沙箱 2C4G",
        "vendor": VendorKind.CPU,
        "price_per_min": 0,
        "mem_gib": 4,
        "cpu": 2,
        "desc": "免费 CPU 沙箱：code-server + Docker，适合工程底座/RAG 阅读实验",
    },
    "a1.cpu.medium": {
        "name": "CPU 沙箱 4C8G",
        "vendor": VendorKind.CPU,
        "price_per_min": 0,
        "mem_gib": 8,
        "cpu": 4,
        "desc": "免费 CPU 沙箱增强档：并行构建、小规模检索评测",
    },
    "b1.gpu-24g": {
        "name": "GPU 24G（NVIDIA 4090 / A10）",
        "vendor": VendorKind.NVIDIA,
        "price_per_min": 3,  # ≈ ¥1.8/时（抢占式，以云厂商实际为准）
        "mem_gib": 24,
        "cpu": 8,
        "desc": "主推档：7B 量化推理、LoRA/小模型训练、PagedAttention 实验",
    },
    "b1.ascend-16g": {
        "name": "昇腾 16G（910B NPU 推理）",
        "vendor": VendorKind.ASCEND,
        "price_per_min": 3,  # ≈ ¥1.8/时（华为云昇腾按量，以实际为准）
        "mem_gib": 16,
        "cpu": 8,
        "desc": "昇腾推理档：vLLM-Ascend/MindIE + Qwen2.5-7B，与 NVIDIA 同课程互换",
    },
    "c1.gpu-80g": {
        "name": "GPU 80G（NVIDIA A100/H100）",
        "vendor": VendorKind.NVIDIA,
        "price_per_min": 20,  # ≈ ¥12/时（按量，以云厂商实际为准）
        "mem_gib": 80,
        "cpu": 16,
        "desc": "高阶档：7B 全参演示、大 batch 训练、多卡通信实验",
    },
    "c1.ascend-64g": {
        "name": "昇腾 64G（910B 训练）",
        "vendor": VendorKind.ASCEND,
        "price_per_min": 20,
        "mem_gib": 64,
        "cpu": 16,
        "desc": "昇腾训练档：910B 多卡、LoRA 分布式训练实验",
    },
}

# ---------------------------------------------------------------------------
# Course -> environment plan (baseline quota + preferred flavor + image)
# Quota numbers are the "附赠额度" advertised on the course page.
# ---------------------------------------------------------------------------

COURSE_PLAN: dict[str, dict[str, Any]] = {
    "ai-infra-fieldguide": {"flavor": "a1.cpu.small", "gpu_minutes": 0, "image": "academy/cpu:u2", "title": "图解手册资料包"},
    "u1-job-map": {"flavor": "a1.cpu.small", "gpu_minutes": 0, "image": "academy/cpu:u2", "title": "岗位地图与学习诊断"},
    "g1-major-map": {"flavor": "a1.cpu.small", "gpu_minutes": 0, "image": "academy/cpu:u2", "title": "专业与方向地图"},
    "rag-production": {"flavor": "b1.gpu-24g", "gpu_minutes": 240, "image": "academy/rag:docpilot-v1", "title": "RAG 从入门到生产"},
    "g2-prep-camp": {"flavor": "b1.gpu-24g", "gpu_minutes": 480, "image": "academy/rag:docpilot-v1", "title": "大学先修：第一个 AI 工程作品"},
    "u2-foundation-camp": {"flavor": "a1.cpu.medium", "gpu_minutes": 240, "image": "academy/cpu:u2", "title": "AI 工程底座"},
    "u3-employment-camp": {"flavor": "b1.gpu-24g", "gpu_minutes": 480, "image": "academy/infer:vllm-7b-q4", "title": "AI Infra 作品集实战营"},
    "u4-advanced-track": {"flavor": "b1.gpu-24g", "gpu_minutes": 480, "image": "academy/train:torch-lora", "title": "高阶方向：工程研究项目"},
    "p1-inference-specialty": {"flavor": "b1.gpu-24g", "gpu_minutes": 480, "image": "academy/infer:vllm-7b-q4", "title": "vLLM / SGLang 推理优化"},
    "p2-inference-system": {"flavor": "b1.gpu-24g", "gpu_minutes": 480, "image": "academy/infer:vllm-7b-q4", "title": "生产级推理系统设计"},
    "p3-platform-system": {"flavor": "b1.gpu-24g", "gpu_minutes": 480, "image": "academy/platform:k8s-lab", "title": "GPU 算力平台与调度"},
    "p4-training-rl-infra": {"flavor": "b1.gpu-24g", "gpu_minutes": 480, "image": "academy/train:torch-lora", "title": "分布式训练与 RL Infra"},
    "b1-enterprise": {"flavor": "", "gpu_minutes": 0, "image": "", "title": "企业内训与工程方案评审"},
}

# Ascend variants offered alongside NVIDIA for the same course body.
ASCEND_ALT: dict[str, str] = {
    "rag-production": "b1.ascend-16g",
    "p1-inference-specialty": "b1.ascend-16g",
    "p2-inference-system": "b1.ascend-16g",
    "p3-platform-system": "b1.ascend-16g",
    "p4-training-rl-infra": "c1.ascend-64g",
}

# ---------------------------------------------------------------------------
# Provider adapters
# ---------------------------------------------------------------------------


class ProviderError(RuntimeError):
    pass


class BaseProvider:
    name = "base"

    def available(self) -> bool:
        return False

    def provision(self, ws: Workspace) -> None:
        """Create the cloud instance; sets instance_id / access_url / region.
        Raises ProviderError on failure (caller marks the workspace ERROR)."""
        raise NotImplementedError

    def stop(self, ws: Workspace) -> None:
        raise NotImplementedError

    def start(self, ws: Workspace) -> None:
        raise NotImplementedError

    def destroy(self, ws: Workspace) -> None:
        raise NotImplementedError


class LocalProvider(BaseProvider):
    """Dev/simulation driver.

    Simulates the full lifecycle without touching a real cloud: state is
    tracked on the workspace rows themselves, provisioning is instant, and
    the access url/token are synthetic. Enables complete testing of the
    admin flow (quota, billing, idle suspend, recycle, capacity, alerts).
    """

    name = "local"

    def available(self) -> bool:
        return True

    def provision(self, ws: Workspace) -> None:
        ws.instance_id = f"sim-{ws.id}-{secrets.token_hex(4)}"
        ws.access_url = f"https://ws-{ws.id}-{ws.course_slug}.academy.lan"
        ws.access_token = "dev-" + secrets.token_urlsafe(16)
        ws.region = "sim-east-1"
        ws.last_error = ""

    # Lifecycle ops are no-ops in the simulation driver (state lives on the
    # workspace row); the cloud adapter replaces these with real API calls.
    def stop(self, ws: Workspace) -> None:
        return None

    def start(self, ws: Workspace) -> None:
        return None

    def destroy(self, ws: Workspace) -> None:
        return None


class CloudProvider(BaseProvider):
    """Production skeleton for renting cloud GPU (no self-hosted servers).

    Enable by setting WS_PROVIDER=tencent|huawei|aliyun and providing the
    credentials for that vendor. Wiring points below map 1:1 to the vendor
    SDK. For 昇腾 choose WS_PROVIDER=huawei with an Ascend-A2/910B flavor
    (the p1-trustworthy profiles/ascend-a2.json documents the image digest).

    Concurrency guarantee: capacity limits are enforced *before* calling
    provision(), so a cloud API failure marks the workspace ERROR and is
    counted into the success-rate metric.
    """

    name = "cloud"

    def __init__(self, vendor: str):
        self.vendor = vendor

    def available(self) -> bool:
        creds = {
            "tencent": ["TENCENT_SECRET_ID", "TENCENT_SECRET_KEY"],
            "huawei": ["HUAWEI_ACCESS_KEY", "HUAWEI_SECRET_KEY"],
            "aliyun": ["ALIYUN_ACCESS_KEY", "ALIYUN_SECRET_KEY"],
        }.get(self.vendor, [])
        return all(os.environ.get(k) for k in creds)

    def provision(self, ws: Workspace) -> None:
        if self.vendor == "tencent":
            # cloud: Tencent Cloud CCS (TKE) / GPU CVM
            #   body = {... instance_type: ws.flavor ...}
            #   self._post("/ccs/instances", body)
            raise ProviderError("tencent adapter: credentials ok, API wiring pending")
        if self.vendor == "huawei":
            # cloud: Huawei Cloud ECS GPU / ModelArts (Ascend 910B)
            #   body = {... server_flavor: ws.flavor ...}
            raise ProviderError("huawei adapter: credentials ok, API wiring pending")
        if self.vendor == "aliyun":
            # cloud: Aliyun PAI-DLC / ECS GPU
            raise ProviderError("aliyun adapter: credentials ok, API wiring pending")
        raise ProviderError(f"unknown cloud vendor {self.vendor}")


def get_provider() -> BaseProvider:
    if PROVIDER != "local" and CloudProvider(PROVIDER).available():
        return CloudProvider(PROVIDER)
    return LocalProvider()


# ---------------------------------------------------------------------------
# Quota helpers
# ---------------------------------------------------------------------------


def course_plan(course_slug: str) -> dict[str, Any] | None:
    return COURSE_PLAN.get(course_slug)


def baseline_minutes(course_slug: str) -> int:
    plan = course_plan(course_slug)
    return plan["gpu_minutes"] if plan else 0


def topup_minutes(db: Session, user_id: int, course_slug: str) -> int:
    total = db.scalar(
        select(func.coalesce(func.sum(WorkspaceQuotaGrant.delta_minutes), 0)).where(
            WorkspaceQuotaGrant.user_id == user_id,
            WorkspaceQuotaGrant.course_slug == course_slug,
        )
    )
    return int(total or 0)


def effective_quota(db: Session, user_id: int, course_slug: str) -> int:
    return baseline_minutes(course_slug) + topup_minutes(db, user_id, course_slug)


def used_minutes(db: Session, user_id: int, course_slug: str) -> int:
    total = db.scalar(
        select(func.coalesce(func.sum(Workspace.used_minutes), 0)).where(
            Workspace.user_id == user_id, Workspace.course_slug == course_slug
        )
    )
    return int(total or 0)


def remaining_minutes(db: Session, user_id: int, course_slug: str) -> int:
    plan = course_plan(course_slug)
    if not plan or plan["gpu_minutes"] == 0:
        return 0  # CPU course: unlimited free CPU, no GPU accounting
    return max(0, effective_quota(db, user_id, course_slug) - used_minutes(db, user_id, course_slug))


# ---------------------------------------------------------------------------
# Capacity
# ---------------------------------------------------------------------------


def pool_limit(db: Session, vendor: str) -> int:
    if vendor == "cpu":
        return 0  # CPU sandboxes are free and always available
    row = db.get(WorkspacePool, vendor)
    return row.running_limit if row else DEFAULT_POOL_LIMITS.get(vendor, 0)


def _running_count(db: Session, vendor: str) -> int:
    return int(
        db.scalar(
            select(func.count(Workspace.id)).where(
                Workspace.vendor == VendorKind(vendor),
                Workspace.status.in_([WsStatus.RUNNING, WsStatus.STARTING]),
            )
        )
        or 0
    )


def capacity_available(db: Session, vendor: str) -> bool:
    if vendor == "cpu":
        return True
    # For GPU pools limit == 0 means "no capacity" (scale to 0 -> queue).
    return _running_count(db, vendor) < pool_limit(db, vendor)


def queue_position(db: Session, ws: Workspace) -> int:
    """1-based position among queued workspaces of the same vendor."""
    earlier = db.scalar(
        select(func.count(Workspace.id)).where(
            Workspace.vendor == ws.vendor,
            Workspace.status == WsStatus.QUEUED,
            Workspace.id < ws.id,
        )
    )
    return int(earlier or 0) + 1


# ---------------------------------------------------------------------------
# Billing / ledger
# ---------------------------------------------------------------------------


def _bucket(now: datetime) -> str:
    return now.strftime("%Y-%m-%d")


def bill_minutes(db: Session, ws: Workspace, minutes: int = 1) -> None:
    flavor = FLAVORS.get(ws.flavor)
    rate = flavor["price_per_min"] if flavor else 0
    cost = rate * minutes
    now = datetime.utcnow()
    ws.used_minutes += minutes
    ws.cost_cents += cost
    ws.last_heartbeat_at = now
    db.add(
        WorkspaceLedger(
            workspace_id=ws.id,
            user_id=ws.user_id,
            course_slug=ws.course_slug,
            kind="gpu" if ws.vendor != VendorKind.CPU else "cpu",
            vendor=ws.vendor,
            minutes=minutes,
            cost_cents=cost,
            bucket_date=_bucket(now),
        )
    )
    db.flush()


def record_start(db: Session, ws: Workspace, ok: bool) -> None:
    now = datetime.utcnow()
    ws.start_count += 1
    if not ok:
        ws.start_failed += 1
    db.add(
        WorkspaceLedger(
            workspace_id=ws.id,
            user_id=ws.user_id,
            course_slug=ws.course_slug,
            kind="start",
            vendor=ws.vendor,
            minutes=0,
            cost_cents=0,
            bucket_date=_bucket(now),
        )
    )
    db.flush()


# ---------------------------------------------------------------------------
# Workspace lifecycle
# ---------------------------------------------------------------------------


def existing_active(db: Session, user_id: int, course_slug: str) -> Workspace | None:
    return db.scalars(
        select(Workspace).where(
            Workspace.user_id == user_id,
            Workspace.course_slug == course_slug,
            Workspace.status.in_(
                [
                    WsStatus.QUEUED,
                    WsStatus.STARTING,
                    WsStatus.RUNNING,
                    WsStatus.PAUSED,
                    WsStatus.ERROR,
                ]
            ),
        )
    ).one_or_none()


def start_workspace(
    db: Session,
    user: User,
    course_slug: str,
    flavor: str | None = None,
    title: str = "",
) -> Workspace:
    plan = course_plan(course_slug)
    if not plan or not plan.get("flavor"):
        raise ValueError("该课程暂未开放实战环境，开班说明会在课程页更新")
    flavor = flavor or plan["flavor"]
    if flavor not in FLAVORS:
        raise ValueError("未知的环境档位")
    if plan["gpu_minutes"] == 0 and flavor not in ("a1.cpu.small", "a1.cpu.medium"):
        raise ValueError("该课程仅提供免费 CPU 沙箱")

    ws = existing_active(db, user.id, course_slug)
    if ws is not None:
        return ws

    kind = FLAVORS[flavor]["vendor"]
    if kind != VendorKind.CPU and remaining_minutes(db, user.id, course_slug) <= 0:
        raise ValueError(
            "本课 GPU 额度已用完（含赠送与加购）。可在后台查看花费看板，或联系课程管理员加购额度。"
        )

    # GPU sandboxes are part of the purchased course (生产规则：买课才送额度).
    if kind != VendorKind.CPU:
        from app.models import Course
        from app.services.entitlements import has_access

        db_course = db.scalars(select(Course).where(Course.slug == course_slug)).one_or_none()
        if db_course is not None and db_course.price_cents > 0:
            if not has_access(db, user.id, db_course.id):
                raise ValueError("该课程的 GPU 实战环境随课程购买开通；请先购买课程")

    ws = Workspace(
        user_id=user.id,
        course_slug=course_slug,
        title=title or f"{plan['title']} · 实战环境",
        flavor=flavor,
        vendor=kind,
        image=plan["image"],
        granted_minutes=effective_quota(db, user.id, course_slug),
    )
    db.add(ws)
    db.flush()

    queued_count = int(
        db.scalar(
            select(func.count(Workspace.id)).where(Workspace.status == WsStatus.QUEUED)
        )
        or 0
    )
    if queued_count >= MAX_QUEUED:
        ws.status = WsStatus.ERROR
        ws.last_error = "当前排队人数过多，请稍后再试或联系管理员扩容"
        db.flush()
        return ws

    if capacity_available(db, kind.value):
        _provision(db, ws)
    else:
        ws.status = WsStatus.QUEUED
        ws.last_error = ""
        db.flush()
    return ws


def _provision(db: Session, ws: Workspace) -> None:
    ws.status = WsStatus.STARTING
    ws.last_error = ""
    db.flush()
    ok = True
    try:
        get_provider().provision(ws)
        ws.status = WsStatus.RUNNING
        ws.started_at = ws.started_at or datetime.utcnow()
        ws.last_heartbeat_at = datetime.utcnow()
        ws.paused_at = None
    except Exception as exc:  # provider failure -> ERROR, counted in success-rate
        ws.status = WsStatus.ERROR
        ws.last_error = str(exc)[:480]
        ok = False
    record_start(db, ws, ok)
    db.flush()


def promote_queue(db: Session) -> int:
    """Start queued workspaces as capacity frees up. Returns promoted count."""
    promoted = 0
    for vendor in ("nvidia", "ascend", "cpu"):
        while capacity_available(db, vendor):
            ws = db.scalars(
                select(Workspace)
                .where(Workspace.vendor == VendorKind(vendor), Workspace.status == WsStatus.QUEUED)
                .order_by(Workspace.id.asc())
            ).one_or_none()
            if ws is None:
                break
            _provision(db, ws)
            promoted += 1
    return promoted


def pause_workspace(db: Session, ws: Workspace, reason: str = "") -> None:
    if ws.status not in (WsStatus.RUNNING, WsStatus.STARTING):
        return
    try:
        get_provider().stop(ws)
    except Exception as exc:
        ws.last_error = str(exc)[:480]
    ws.status = WsStatus.PAUSED
    ws.paused_at = datetime.utcnow()
    db.flush()


def resume_workspace(db: Session, ws: Workspace) -> None:
    if ws.status != WsStatus.PAUSED:
        return
    if capacity_available(db, ws.vendor.value):
        try:
            get_provider().start(ws)
        except Exception as exc:
            ws.status = WsStatus.ERROR
            ws.last_error = str(exc)[:480]
            db.flush()
            return
        ws.status = WsStatus.RUNNING
        ws.started_at = datetime.utcnow()
        ws.last_heartbeat_at = datetime.utcnow()
        ws.paused_at = None
        db.flush()
    else:
        ws.status = WsStatus.QUEUED
        ws.last_error = ""
        db.flush()


def stop_workspace(db: Session, ws: Workspace) -> None:
    try:
        get_provider().stop(ws)
    except Exception as exc:
        ws.last_error = str(exc)[:480]
    ws.status = WsStatus.STOPPED
    ws.paused_at = datetime.utcnow()
    db.flush()


def reset_workspace(db: Session, ws: Workspace) -> None:
    """Destroy and re-provision from the course image (数据卷保留策略随镜像说明)."""
    try:
        get_provider().destroy(ws)
    except Exception as exc:
        ws.last_error = str(exc)[:480]
    ws.status = WsStatus.STOPPED
    db.flush()
    if capacity_available(db, ws.vendor.value):
        _provision(db, ws)
    else:
        ws.status = WsStatus.QUEUED
        db.flush()


def recycle_workspace(db: Session, ws: Workspace) -> None:
    try:
        get_provider().destroy(ws)
    except Exception as exc:
        ws.last_error = str(exc)[:480]
    ws.status = WsStatus.RECYCLED
    ws.recycled_at = datetime.utcnow()
    db.flush()


# ---------------------------------------------------------------------------
# Alerts
# ---------------------------------------------------------------------------


def _default_rules(db: Session) -> None:
    if db.query(CostAlertRule).count() == 0:
        db.add_all(
            [
                CostAlertRule(name="学员单日花费上限", scope="user_day", threshold_cents=2000, notify_channel="console"),
                CostAlertRule(name="单个工作区花费上限", scope="workspace", threshold_cents=1000, notify_channel="console"),
                CostAlertRule(name="平台单日总花费告警", scope="total_day", threshold_cents=10000, notify_channel="console"),
            ]
        )
        db.flush()


def check_alerts(db: Session, now: datetime) -> list[CostAlertEvent]:
    today = now.strftime("%Y-%m-%d")
    created: list[CostAlertEvent] = []

    for rule in db.scalars(select(CostAlertRule).where(CostAlertRule.enabled.is_(True))):
        if rule.scope == "user_day":
            rows = db.execute(
                select(
                    WorkspaceLedger.user_id,
                    func.sum(WorkspaceLedger.cost_cents),
                )
                .where(
                    WorkspaceLedger.bucket_date == today,
                    WorkspaceLedger.cost_cents > 0,
                )
                .group_by(WorkspaceLedger.user_id)
            ).all()
            for user_id, total in rows:
                if total >= rule.threshold_cents and not _already_fired(
                    db, rule.id, user_id, today
                ):
                    created.append(
                        _fire(
                            db,
                            rule,
                            user_id=user_id,
                            amount_cents=int(total),
                            message=f"学员 #{user_id} 今日 GPU 花费 ¥{total / 100:.2f} 超过告警线 ¥{rule.threshold_cents / 100:.2f}",
                        )
                    )
        elif rule.scope == "workspace":
            rows = db.execute(
                select(
                    Workspace.id,
                    Workspace.cost_cents,
                    Workspace.user_id,
                ).where(Workspace.cost_cents > 0)
            ).all()
            for ws_id, total, user_id in rows:
                if total >= rule.threshold_cents and not _already_fired(db, rule.id, user_id, today, ws_id):
                    created.append(
                        _fire(
                            db,
                            rule,
                            user_id=user_id,
                            workspace_id=ws_id,
                            amount_cents=int(total),
                            message=f"工作区 #{ws_id} 累计花费 ¥{total / 100:.2f} 超过告警线 ¥{rule.threshold_cents / 100:.2f}",
                        )
                    )
        elif rule.scope == "total_day":
            total = int(
                db.scalar(
                    select(func.coalesce(func.sum(WorkspaceLedger.cost_cents), 0)).where(
                        WorkspaceLedger.bucket_date == today,
                        WorkspaceLedger.cost_cents > 0,
                    )
                )
                or 0
            )
            if total >= rule.threshold_cents and not _already_fired(db, rule.id, None, today):
                created.append(
                    _fire(
                        db,
                        rule,
                        amount_cents=total,
                        message=f"今日平台 GPU 总花费 ¥{total / 100:.2f} 超过告警线 ¥{rule.threshold_cents / 100:.2f}",
                    )
                )
    return created


def _already_fired(db: Session, rule_id: int, user_id: int | None, day: str, ws_id: int | None = None) -> bool:
    return (
        db.query(CostAlertEvent)
        .filter(
            CostAlertEvent.rule_id == rule_id,
            CostAlertEvent.user_id == user_id,
            CostAlertEvent.workspace_id == ws_id,
            CostAlertEvent.triggered_at >= datetime.utcnow() - timedelta(hours=24),
        )
        .count()
        > 0
    )


def _fire(db: Session, rule: CostAlertRule, **kw: Any) -> CostAlertEvent:
    event = CostAlertEvent(rule_id=rule.id, **kw)
    db.add(event)
    db.flush()
    return event


# ---------------------------------------------------------------------------
# Scheduler tick: billing + idle suspend + recycle + queue + alerts
# ---------------------------------------------------------------------------


def seed_pools(db: Session) -> None:
    for vendor, limit in DEFAULT_POOL_LIMITS.items():
        if db.get(WorkspacePool, vendor) is None:
            db.add(WorkspacePool(vendor=vendor, running_limit=limit))
    db.flush()


def tick(db: Session, now: datetime | None = None) -> dict[str, Any]:
    now = now or datetime.utcnow()
    seed_pools(db)
    _default_rules(db)

    promoted = promote_queue(db)

    billable = db.scalars(
        select(Workspace).where(Workspace.status == WsStatus.RUNNING)
    ).all()
    billed = 0
    auto_paused = 0
    for ws in billable:
        # cost accrual: one minute per tick while RUNNING
        bill_minutes(db, ws, 1)
        billed += 1
        # quota enforcement
        if ws.vendor != VendorKind.CPU:
            used = used_minutes(db, ws.user_id, ws.course_slug)
            if used >= ws.granted_minutes:
                pause_workspace(db, ws)
                auto_paused += 1
                continue
        # idle suspension
        hb = ws.last_heartbeat_at
        if hb and (now - hb).total_seconds() > IDLE_TIMEOUT_MINUTES * 60:
            pause_workspace(db, ws)
            auto_paused += 1

    recycled = 0
    if now.hour == RECYCLE_HOUR and now.minute < TICK_SECONDS // 60 + 1:
        stale = db.scalars(
            select(Workspace).where(
                Workspace.status.in_([WsStatus.RUNNING, WsStatus.PAUSED, WsStatus.STARTING])
            )
        ).all()
        for ws in stale:
            recycle_workspace(db, ws)
            recycled += 1

    events = check_alerts(db, now)
    db.commit()
    return {
        "promoted": promoted,
        "billed_minutes": billed,
        "auto_paused": auto_paused,
        "recycled": recycled,
        "alerts": len(events),
    }


def run_scheduler() -> None:
    from app.database import SessionLocal

    while True:
        try:
            with SessionLocal() as db:
                tick(db)
        except Exception:
            pass
        time.sleep(TICK_SECONDS)


_scheduler_thread: threading.Thread | None = None


def start_scheduler() -> None:
    global _scheduler_thread
    if _scheduler_thread is not None and _scheduler_thread.is_alive():
        return
    _scheduler_thread = threading.Thread(target=run_scheduler, daemon=True, name="ws-scheduler")
    _scheduler_thread.start()
