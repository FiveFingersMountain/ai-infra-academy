"""Workspace platform API: learner self-service + admin cost/quota control.

Learner  (/workspaces)      : start / pause / resume / stop / reset / heartbeat
Admin    (/admin/workspaces): overview, list+force ops, quotas, costs, alerts,
                              pools & scaling (NVIDIA + Ascend), recycle-now
"""

from datetime import datetime, timedelta
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.deps import get_current_admin, get_current_user, require_roles
from app.models import AdminRole, AdminUser, Course, Entitlement, User
from app.models_workspaces import (
    AdminOpLog,
    CostAlertEvent,
    CostAlertRule,
    VendorKind,
    Workspace,
    WorkspaceLedger,
    WorkspacePool,
    WorkspaceQuotaGrant,
    WsStatus,
)
from app.services import workspaces as ws
from app.services.admin_ops import record_operation as _record_op

router = APIRouter(prefix="/workspaces", tags=["workspaces"])
admin_router = APIRouter(prefix="/admin/workspaces", tags=["admin-workspaces"])


# ---------------------------------------------------------------------------
# Public plan catalog (course -> flavor / quota / price, for course pages)
# ---------------------------------------------------------------------------


@router.get("/plans")
def list_plans() -> list[dict]:
    plans = []
    for slug, plan in ws.COURSE_PLAN.items():
        flavor = ws.FLAVORS.get(plan["flavor"])
        ascend_alt = ws.ASCEND_ALT.get(slug)
        ascend = ws.FLAVORS.get(ascend_alt) if ascend_alt else None
        plans.append(
            {
                "course_slug": slug,
                "title": plan["title"],
                "flavor": plan["flavor"],
                "vendor": flavor["vendor"].value if flavor else None,
                "flavor_name": flavor["name"] if flavor else None,
                "flavor_desc": flavor["desc"] if flavor else None,
                "price_per_min_cents": flavor["price_per_min"] if flavor else 0,
                "gpu_minutes": plan["gpu_minutes"],
                "image": plan["image"],
                "ascend_alt": (ascend["name"] if ascend else None),
            }
        )
    return plans


@router.get("/plans/{course_slug}")
def get_plan(course_slug: str) -> dict:
    plan = ws.course_plan(course_slug)
    if not plan or not plan.get("flavor"):
        raise HTTPException(404, "该课程暂未开放实战环境")
    flavor = ws.FLAVORS[plan["flavor"]]
    return {
        "course_slug": course_slug,
        "title": plan["title"],
        "flavor": plan["flavor"],
        "vendor": flavor["vendor"].value,
        "flavor_name": flavor["name"],
        "flavor_desc": flavor["desc"],
        "price_per_min_cents": flavor["price_per_min"],
        "gpu_minutes": plan["gpu_minutes"],
        "image": plan["image"],
    }


# ---------------------------------------------------------------------------
# Learner self-service
# ---------------------------------------------------------------------------


def _payload(db: Session, w: Workspace) -> dict:
    plan = ws.course_plan(w.course_slug)
    return {
        "id": w.id,
        "course_slug": w.course_slug,
        "title": w.title,
        "flavor": w.flavor,
        "vendor": w.vendor.value,
        "image": w.image,
        "status": w.status.value,
        "queue_position": ws.queue_position(db, w) if w.status == WsStatus.QUEUED else None,
        "queue_eta_minutes": ws.estimate_queue_wait(db, w),
        "access_url": w.access_url if w.status == WsStatus.RUNNING else "",
        "access_token": w.access_token if w.status == WsStatus.RUNNING else "",
        "region": w.region,
        "gpu_minutes": plan["gpu_minutes"] if plan else 0,
        "granted_minutes": w.granted_minutes,
        "used_minutes": w.used_minutes,
        "remaining_minutes": ws.remaining_minutes(db, w.user_id, w.course_slug),
        "cost_cents": w.cost_cents,
        "last_error": w.last_error,
        "started_at": w.started_at.isoformat() if w.started_at else None,
        "created_at": w.created_at.isoformat(),
    }


@router.get("/my")
def my_workspaces(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> list[dict]:
    rows = db.scalars(
        select(Workspace).where(Workspace.user_id == user.id).order_by(Workspace.id.desc())
    ).all()
    return [_payload(db, w) for w in rows]


class StartRequest(BaseModel):
    course_slug: str = Field(min_length=2, max_length=64)
    flavor: str | None = None
    title: str = ""


@router.post("/start")
def start_workspace(
    req: StartRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    try:
        w = ws.start_workspace(db, user, req.course_slug, req.flavor, req.title)
    except ValueError as exc:
        raise HTTPException(400, str(exc))
    return _payload(db, w)


def _get_owned(workspace_id: int, user: User, db: Session) -> Workspace:
    w = db.get(Workspace, workspace_id)
    if w is None or w.user_id != user.id:
        raise HTTPException(404, "工作区不存在")
    return w


@router.post("/{workspace_id}/pause")
def pause(workspace_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    w = _get_owned(workspace_id, user, db)
    if w.status in (WsStatus.RUNNING, WsStatus.STARTING):
        ws.pause_workspace(db, w)
    return _payload(db, w)


@router.post("/{workspace_id}/resume")
def resume(workspace_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    w = _get_owned(workspace_id, user, db)
    if w.status == WsStatus.QUEUED:
        raise HTTPException(400, "正在排队等待资源，请稍候")
    ws.resume_workspace(db, w)
    return _payload(db, w)


@router.post("/{workspace_id}/stop")
def stop(workspace_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    w = _get_owned(workspace_id, user, db)
    ws.stop_workspace(db, w)
    return _payload(db, w)


@router.post("/{workspace_id}/reset")
def reset(workspace_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    w = _get_owned(workspace_id, user, db)
    ws.reset_workspace(db, w)
    return _payload(db, w)


@router.post("/{workspace_id}/heartbeat")
def heartbeat(workspace_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> dict:
    w = _get_owned(workspace_id, user, db)
    if w.status == WsStatus.RUNNING:
        w.last_heartbeat_at = datetime.utcnow()
        db.flush()
    return _payload(db, w)


# ---------------------------------------------------------------------------
# Admin: overview / capacity / success rate
# ---------------------------------------------------------------------------


def _vendor_stats(db: Session) -> list[dict]:
    ws.seed_pools(db)
    out = []
    for vendor in ("nvidia", "ascend", "cpu"):
        limit = ws.pool_limit(db, vendor)
        running = int(
            db.scalar(
                select(func.count(Workspace.id)).where(
                    Workspace.vendor == VendorKind(vendor),
                    Workspace.status.in_([WsStatus.RUNNING, WsStatus.STARTING]),
                )
            )
            or 0
        )
        queued = int(
            db.scalar(
                select(func.count(Workspace.id)).where(
                    Workspace.vendor == VendorKind(vendor),
                    Workspace.status == WsStatus.QUEUED,
                )
            )
            or 0
        )
        out.append(
            {
                "vendor": vendor,
                "label": "CPU" if vendor == "cpu" else "NVIDIA" if vendor == "nvidia" else "昇腾",
                "running": running,
                "queued": queued,
                "limit": limit,
                "unlimited": vendor == "cpu",
                "price_per_min_cents": ws.FLAVORS["a1.cpu.small"]["price_per_min"]
                if vendor == "cpu"
                else ws.FLAVORS["b1.gpu-24g"]["price_per_min"]
                if vendor == "nvidia"
                else ws.FLAVORS["b1.ascend-16g"]["price_per_min"],
            }
        )
    return out


def _cost_between(db: Session, since: datetime) -> int:
    return int(
        db.scalar(
            select(func.coalesce(func.sum(WorkspaceLedger.cost_cents), 0)).where(
                WorkspaceLedger.created_at >= since, WorkspaceLedger.cost_cents > 0
            )
        )
        or 0
    )


@admin_router.get("/overview")
def overview(admin: AdminUser = Depends(get_current_admin), db: Session = Depends(get_db)) -> dict:
    ws.seed_pools(db)
    now = datetime.utcnow()
    today = now.replace(hour=0, minute=0, second=0, microsecond=0)

    total = db.query(Workspace).count()
    running = db.query(Workspace).filter(
        Workspace.status.in_([WsStatus.RUNNING, WsStatus.STARTING])
    ).count()
    paused = db.query(Workspace).filter(Workspace.status == WsStatus.PAUSED).count()
    queued = db.query(Workspace).filter(Workspace.status == WsStatus.QUEUED).count()
    error = db.query(Workspace).filter(Workspace.status == WsStatus.ERROR).count()
    recycled = db.query(Workspace).filter(Workspace.status == WsStatus.RECYCLED).count()

    start_total = db.query(func.coalesce(func.sum(Workspace.start_count), 0)).scalar() or 0
    start_failed = db.query(func.coalesce(func.sum(Workspace.start_failed), 0)).scalar() or 0
    success_rate = round((start_total - start_failed) / start_total, 4) if start_total else 1.0

    total_granted = int(db.query(func.coalesce(func.sum(Workspace.granted_minutes), 0)).scalar() or 0)
    total_used = int(db.query(func.coalesce(func.sum(Workspace.used_minutes), 0)).scalar() or 0)

    # 调度器健康：读单例租约（过期/无主 = 调度可能已停）
    scheduler_healthy = False
    scheduler_owner = ""
    lease_expires = None
    try:
        lease = db.get(ws.SchedulerLease, 1)
        if lease is not None:
            scheduler_owner = lease.owner or ""
            lease_expires = lease.expires_at.isoformat() if lease.expires_at else None
            scheduler_healthy = bool(lease.expires_at and lease.expires_at > now)
    except Exception:  # noqa: BLE001 - 旧库未迁移时不影响概览
        pass

    return {
        "totals": {
            "workspaces": total,
            "running": running,
            "paused": paused,
            "queued": queued,
            "error": error,
            "recycled": recycled,
            "success_rate": success_rate,
            "granted_minutes": total_granted,
            "used_minutes": total_used,
        },
        "scheduler": {
            "healthy": scheduler_healthy,
            "owner": scheduler_owner,
            "lease_expires_at": lease_expires,
            "tick_seconds": ws.TICK_SECONDS,
        },
        "costs": {
            "today_cents": _cost_between(db, today),
            "week_cents": _cost_between(db, now - timedelta(days=7)),
            "month_cents": _cost_between(db, now - timedelta(days=30)),
            "provider": ws.PROVIDER,
            "idle_timeout_min": ws.IDLE_TIMEOUT_MINUTES,
            "recycle_hour": ws.RECYCLE_HOUR,
        },
        "vendors": _vendor_stats(db),
    }


class ScaleRequest(BaseModel):
    vendor: str = Field(pattern=r"^(nvidia|ascend|cpu)$")
    delta: int = Field(ge=-100, le=100)


@admin_router.post("/scale")
def scale_pool(
    req: ScaleRequest,
    admin: AdminUser = Depends(require_roles(AdminRole.OWNER, AdminRole.OPS)),
    db: Session = Depends(get_db),
) -> dict:
    """扩容 / 缩容池容量；缩容不会中断运行中的实例，只停止新调度。"""
    row = db.get(WorkspacePool, req.vendor)
    if row is None:
        row = WorkspacePool(vendor=req.vendor, running_limit=0)
        db.add(row)
    row.running_limit = max(0, row.running_limit + req.delta)
    db.flush()
    promoted = ws.promote_queue(db) if req.delta > 0 else 0
    _record_op(db, admin, "pool.scale", "pool", req.vendor,
               {"vendor": req.vendor, "delta": req.delta, "running_limit": row.running_limit, "promoted": promoted})
    db.commit()
    return {"vendor": req.vendor, "running_limit": row.running_limit, "promoted": promoted}


# ---------------------------------------------------------------------------
# Admin: workspace list + force operations (快速恢复)
# ---------------------------------------------------------------------------


@admin_router.get("/list")
def list_workspaces(
    status: str | None = None,
    vendor: str | None = None,
    course_slug: str | None = None,
    q: str | None = None,
    page: int = 1,
    page_size: int = 20,
    admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> dict:
    query = db.query(Workspace).order_by(Workspace.id.desc())
    if status:
        query = query.filter(Workspace.status == WsStatus(status))
    if vendor:
        query = query.filter(Workspace.vendor == VendorKind(vendor))
    if course_slug:
        query = query.filter(Workspace.course_slug == course_slug)
    if q:
        # 按学员检索：手机号 / 昵称 / 环境标题（运维定位「谁的环境卡了」）
        query = (
            query.outerjoin(User, Workspace.user_id == User.id)
            .filter(
                or_(
                    Workspace.title.ilike(f"%{q}%"),
                    User.phone.ilike(f"%{q}%"),
                    User.nickname.ilike(f"%{q}%"),
                )
            )
        )
    total = query.count()
    items = query.offset((page - 1) * page_size).limit(page_size).all()
    user_ids = {w.user_id for w in items}
    users = {
        u.id: u
        for u in db.query(User).filter(User.id.in_(user_ids)).all()
    } if user_ids else {}
    return {
        "total": total,
        "items": [
            {
                **_payload(db, w),
                "user_id": w.user_id,
                "user_phone": users[w.user_id].phone if w.user_id in users else None,
                "user_nickname": users[w.user_id].nickname if w.user_id in users else None,
                "provider": w.provider,
                "instance_id": w.instance_id,
                "paused_at": w.paused_at.isoformat() if w.paused_at else None,
            }
            for w in items
        ],
    }


def _admin_get(workspace_id: int, db: Session) -> Workspace:
    w = db.get(Workspace, workspace_id)
    if w is None:
        raise HTTPException(404, "工作区不存在")
    return w


workspace_operator = require_roles(AdminRole.OWNER, AdminRole.OPS)


def require_operation_confirmation(confirmed: bool) -> None:
    if settings.environment != "dev" and not confirmed:
        raise HTTPException(422, "请确认算力操作后再提交")


@admin_router.post("/{workspace_id}/suspend")
def admin_suspend(workspace_id: int, admin: AdminUser = Depends(get_current_admin), db: Session = Depends(get_db)) -> dict:
    w = _admin_get(workspace_id, db)
    ws.pause_workspace(db, w, "admin-suspend")
    _record_op(db, admin, "workspace.suspend", "workspace", w.id,
               {"course_slug": w.course_slug, "user_id": w.user_id})
    return _payload(db, w)


@admin_router.post("/{workspace_id}/resume")
def admin_resume(workspace_id: int, admin: AdminUser = Depends(get_current_admin), db: Session = Depends(get_db)) -> dict:
    w = _admin_get(workspace_id, db)
    ws.resume_workspace(db, w)
    _record_op(db, admin, "workspace.resume", "workspace", w.id,
               {"course_slug": w.course_slug, "user_id": w.user_id})
    return _payload(db, w)


@admin_router.post("/{workspace_id}/stop")
def admin_stop(
    workspace_id: int, confirmed: bool = False, admin: AdminUser = Depends(workspace_operator),
    db: Session = Depends(get_db),
) -> dict:
    require_operation_confirmation(confirmed)
    w = _admin_get(workspace_id, db)
    ws.stop_workspace(db, w)
    _record_op(db, admin, "workspace.stop", "workspace", w.id,
               {"course_slug": w.course_slug, "user_id": w.user_id})
    return _payload(db, w)


@admin_router.post("/{workspace_id}/reset")
def admin_reset(
    workspace_id: int, confirmed: bool = False, admin: AdminUser = Depends(workspace_operator),
    db: Session = Depends(get_db),
) -> dict:
    require_operation_confirmation(confirmed)
    w = _admin_get(workspace_id, db)
    ws.reset_workspace(db, w)
    _record_op(db, admin, "workspace.reset", "workspace", w.id,
               {"course_slug": w.course_slug, "user_id": w.user_id})
    return _payload(db, w)


@admin_router.post("/recycle-now")
def recycle_now(
    course_slug: str | None = None,
    mode: Literal["pause", "stop"] = "pause",
    confirmed: bool = False,
    admin: AdminUser = Depends(workspace_operator),
    db: Session = Depends(get_db),
) -> dict:
    """Ops 一键回收。

    不传 course_slug：全局空闲挂起 + 队列补位（日常运维）。
    传 course_slug：针对该课程「下课」——mode=stop（默认，停止并保留数据，
    不再计费）或 mode=pause（仅挂起）。回收不会销毁学员数据卷。
    """
    require_operation_confirmation(confirmed)
    if mode == "stop" and not course_slug:
        raise HTTPException(422, "停止环境时请选择课程")
    now = datetime.utcnow()
    query = select(Workspace).where(
        Workspace.status.in_([WsStatus.RUNNING, WsStatus.PAUSED, WsStatus.STARTING])
    )
    if course_slug:
        query = query.where(Workspace.course_slug == course_slug)
    rows = db.scalars(query).all()

    idle_paused = 0
    stopped = 0
    if course_slug and mode == "stop":
        for w in rows:
            if w.status in (WsStatus.RUNNING, WsStatus.STARTING, WsStatus.PAUSED):
                ws.stop_workspace(db, w)
                stopped += 1
    else:
        for w in rows:
            # 与 tick 相同的回退链：老数据可能没有心跳，缺失时按启动/创建时间判定闲置
            hb = w.last_heartbeat_at or w.started_at or w.created_at
            if hb and (now - hb).total_seconds() > ws.IDLE_TIMEOUT_MINUTES * 60:
                ws.pause_workspace(db, w)
                idle_paused += 1
    promoted = ws.promote_queue(db)
    _record_op(db, admin, "recycle." + ("stop" if course_slug and mode == "stop" else "pause"),
               "class" if course_slug else "global",
               course_slug or "",
               {"idle_paused": idle_paused, "stopped": stopped, "promoted": promoted, "mode": mode})
    db.commit()
    return {"idle_paused": idle_paused, "stopped": stopped, "promoted": promoted}


# ---------------------------------------------------------------------------
# Admin: class batch start (导师开班)
# ---------------------------------------------------------------------------


class BatchStartRequest(BaseModel):
    course_slug: str = Field(min_length=2, max_length=64)
    # 不传则默认给「已购该课（有 entitlement）」的全部学员开班。
    user_ids: list[int] | None = None


@admin_router.post("/batch-start")
def batch_start(
    req: BatchStartRequest,
    admin: AdminUser = Depends(require_roles(AdminRole.OWNER, AdminRole.OPS)),
    db: Session = Depends(get_db),
) -> dict:
    """导师一键开班：给全班批量创建（或复用）环境。

    - 容量不足的学员进入排队，不会被判失败；扩容后自动补位。
    - 已存在活跃环境的学员直接复用（幂等），不会重复计费。
    - 未购买 / 额度用尽的学员会被跳过并在结果里给出原因。
    """
    plan = ws.course_plan(req.course_slug)
    if not plan or not plan.get("flavor"):
        raise HTTPException(400, "该课程未开放实战环境")

    if req.user_ids:
        users = [u for uid in req.user_ids if (u := db.get(User, uid)) is not None]
    else:
        db_course = db.scalars(select(Course).where(Course.slug == req.course_slug)).one_or_none()
        if db_course is None:
            raise HTTPException(400, "未找到该课程记录，请在开班时提供学员名单")
        entitlements = db.scalars(
            select(Entitlement).where(Entitlement.course_id == db_course.id)
        ).all()
        users = [u for e in entitlements if (u := db.get(User, e.user_id)) is not None]

    started = queued = reused = skipped = 0
    results: list[dict] = []
    for user in users:
        existing = ws.existing_active(db, user.id, req.course_slug)
        if existing is not None:
            reused += 1
            results.append(
                {
                    "user_id": user.id,
                    "workspace_id": existing.id,
                    "status": existing.status.value,
                    "error": existing.last_error or "",
                }
            )
            continue
        try:
            w = ws.start_workspace(db, user, req.course_slug)
            status = w.status.value
            if status == "running":
                started += 1
            elif status == "queued":
                queued += 1
            elif status == "error":
                skipped += 1
            else:
                reused += 1
            results.append(
                {
                    "user_id": user.id,
                    "workspace_id": w.id,
                    "status": status,
                    "error": w.last_error or "",
                }
            )
        except ValueError as exc:
            skipped += 1
            results.append({"user_id": user.id, "status": "skipped", "error": str(exc)})

    promoted = ws.promote_queue(db)
    _record_op(db, admin, "class.batch-start", "class", req.course_slug,
               {"eligible": len(users), "started": started, "queued": queued,
                "reused": reused, "skipped": skipped, "promoted": promoted})
    db.commit()
    return {
        "course_slug": req.course_slug,
        "plan_title": plan["title"],
        "flavor": plan["flavor"],
        "stats": {
            "eligible": len(users),
            "started": started,
            "queued": queued,
            "reused": reused,
            "skipped": skipped,
            "promoted": promoted,
        },
        "results": results,
    }


# ---------------------------------------------------------------------------
# Admin: quotas
# ---------------------------------------------------------------------------


@admin_router.get("/quotas")
def list_quotas(admin: AdminUser = Depends(get_current_admin), db: Session = Depends(get_db)) -> dict:
    plans = []
    for slug, plan in ws.COURSE_PLAN.items():
        if not plan.get("flavor"):
            continue
        used = int(
            db.scalar(
                select(func.coalesce(func.sum(Workspace.used_minutes), 0)).where(
                    Workspace.course_slug == slug
                )
            )
            or 0
        )
        plans.append(
            {
                "course_slug": slug,
                "title": plan["title"],
                "baseline_minutes": plan["gpu_minutes"],
                "used_minutes": used,
                "flavor": plan["flavor"],
            }
        )
    recent = db.scalars(
        select(WorkspaceQuotaGrant).order_by(WorkspaceQuotaGrant.id.desc()).limit(10)
    ).all()
    return {
        "courses": plans,
        "recent_grants": [
            {
                "id": g.id,
                "user_id": g.user_id,
                "course_slug": g.course_slug,
                "delta_minutes": g.delta_minutes,
                "reason": g.reason,
                "operator": g.operator,
                "created_at": g.created_at.isoformat(),
            }
            for g in recent
        ],
    }


class QuotaAdjustRequest(BaseModel):
    user_id: int = Field(ge=1)
    course_slug: str
    delta_minutes: int = Field(ge=-100000, le=100000)
    reason: str = ""


@admin_router.post("/quotas/adjust")
def adjust_quota(
    req: QuotaAdjustRequest,
    admin: AdminUser = Depends(require_roles(AdminRole.OWNER, AdminRole.OPS)),
    db: Session = Depends(get_db),
) -> dict:
    if ws.course_plan(req.course_slug) is None:
        raise HTTPException(400, "未知课程")
    db.add(
        WorkspaceQuotaGrant(
            user_id=req.user_id,
            course_slug=req.course_slug,
            delta_minutes=req.delta_minutes,
            reason=req.reason,
            operator=admin.username,
        )
    )
    db.flush()
    _record_op(db, admin, "quota.adjust", "quota", f"{req.user_id}:{req.course_slug}",
               {"delta_minutes": req.delta_minutes, "reason": req.reason,
                "effective_after": ws.effective_quota(db, req.user_id, req.course_slug)})
    return {
        "user_id": req.user_id,
        "course_slug": req.course_slug,
        "effective_quota_minutes": ws.effective_quota(db, req.user_id, req.course_slug),
        "used_minutes": ws.used_minutes(db, req.user_id, req.course_slug),
        "remaining_minutes": ws.remaining_minutes(db, req.user_id, req.course_slug),
    }


# ---------------------------------------------------------------------------
# Admin: cost statistics (成本看板)
# ---------------------------------------------------------------------------


@admin_router.get("/costs")
def cost_dashboard(
    days: int = 30,
    admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> dict:
    since = datetime.utcnow() - timedelta(days=days)

    daily = db.execute(
        select(
            WorkspaceLedger.bucket_date,
            func.sum(WorkspaceLedger.cost_cents),
            func.sum(WorkspaceLedger.minutes),
        )
        .where(WorkspaceLedger.created_at >= since, WorkspaceLedger.cost_cents > 0)
        .group_by(WorkspaceLedger.bucket_date)
        .order_by(WorkspaceLedger.bucket_date)
    ).all()

    by_course = db.execute(
        select(
            WorkspaceLedger.course_slug,
            func.sum(WorkspaceLedger.cost_cents),
            func.sum(WorkspaceLedger.minutes),
        )
        .where(WorkspaceLedger.created_at >= since, WorkspaceLedger.cost_cents > 0)
        .group_by(WorkspaceLedger.course_slug)
        .order_by(func.sum(WorkspaceLedger.cost_cents).desc())
    ).all()

    by_vendor = db.execute(
        select(
            WorkspaceLedger.vendor,
            func.sum(WorkspaceLedger.cost_cents),
        )
        .where(WorkspaceLedger.created_at >= since, WorkspaceLedger.cost_cents > 0)
        .group_by(WorkspaceLedger.vendor)
    ).all()

    by_user = db.execute(
        select(
            WorkspaceLedger.user_id,
            func.sum(WorkspaceLedger.cost_cents),
        )
        .where(WorkspaceLedger.created_at >= since, WorkspaceLedger.cost_cents > 0)
        .group_by(WorkspaceLedger.user_id)
        .order_by(func.sum(WorkspaceLedger.cost_cents).desc())
        .limit(10)
    ).all()

    return {
        "range_days": days,
        "series": {
            "daily": [[d, int(c)] for d, c, _m in daily],
            "by_course": [[c, int(cost)] for c, cost, _m in by_course],
            "by_vendor": [[v.value, int(cost)] for v, cost in by_vendor],
            "top_users": [[str(uid), int(cost)] for uid, cost in by_user],
        },
    }


# ---------------------------------------------------------------------------
# Admin: cost alert rules & events
# ---------------------------------------------------------------------------


class AlertRuleRequest(BaseModel):
    name: str = ""
    scope: str = Field(pattern=r"^(user_day|workspace|total_day)$")
    threshold_cents: int = Field(ge=1)
    enabled: bool = True
    notify_channel: str = "console"


@admin_router.get("/alerts")
def list_alerts(admin: AdminUser = Depends(get_current_admin), db: Session = Depends(get_db)) -> dict:
    rules = db.scalars(select(CostAlertRule).order_by(CostAlertRule.id)).all()
    events = db.scalars(
        select(CostAlertEvent).order_by(CostAlertEvent.id.desc()).limit(50)
    ).all()
    return {
        "rules": [
            {
                "id": r.id,
                "name": r.name,
                "scope": r.scope,
                "threshold_cents": r.threshold_cents,
                "enabled": r.enabled,
                "notify_channel": r.notify_channel,
            }
            for r in rules
        ],
        "events": [
            {
                "id": e.id,
                "rule_id": e.rule_id,
                "user_id": e.user_id,
                "workspace_id": e.workspace_id,
                "amount_cents": e.amount_cents,
                "message": e.message,
                "acknowledged": e.acknowledged,
                "triggered_at": e.triggered_at.isoformat(),
            }
            for e in events
        ],
    }


@admin_router.post("/alerts")
def create_alert_rule(
    req: AlertRuleRequest,
    admin: AdminUser = Depends(require_roles(AdminRole.OWNER, AdminRole.OPS)),
    db: Session = Depends(get_db),
) -> dict:
    rule = CostAlertRule(**req.model_dump())
    db.add(rule)
    db.flush()
    _record_op(db, admin, "alert.create", "alert", rule.id,
               {"name": rule.name, "scope": rule.scope, "threshold_cents": rule.threshold_cents})
    return {"id": rule.id, "name": rule.name, "scope": rule.scope, "threshold_cents": rule.threshold_cents}


@admin_router.post("/alerts/{rule_id}/toggle")
def toggle_alert_rule(
    rule_id: int,
    admin: AdminUser = Depends(require_roles(AdminRole.OWNER, AdminRole.OPS)),
    db: Session = Depends(get_db),
) -> dict:
    rule = db.get(CostAlertRule, rule_id)
    if rule is None:
        raise HTTPException(404, "规则不存在")
    rule.enabled = not rule.enabled
    db.flush()
    _record_op(db, admin, "alert.toggle", "alert", rule.id, {"enabled": rule.enabled})
    return {"id": rule.id, "enabled": rule.enabled}


@admin_router.post("/alerts/events/{event_id}/ack")
def acknowledge_alert(
    event_id: int,
    admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> dict:
    event = db.get(CostAlertEvent, event_id)
    if event is None:
        raise HTTPException(404, "告警不存在")
    event.acknowledged = True
    db.flush()
    return {"id": event.id, "acknowledged": True}


# ---------------------------------------------------------------------------
# Admin: operation audit (操作审计)
# ---------------------------------------------------------------------------


@admin_router.get("/op-logs")
def list_op_logs(
    action: str | None = None,
    admin_name: str | None = None,
    page: int = 1,
    page_size: int = 30,
    admin: AdminUser = Depends(require_roles(AdminRole.OWNER, AdminRole.OPS)),
    db: Session = Depends(get_db),
) -> dict:
    """后台操作审计查询：谁在何时对哪个对象做了什么（越权/涉钱操作留痕）。"""
    query = db.query(AdminOpLog).order_by(AdminOpLog.id.desc())
    if action:
        query = query.filter(AdminOpLog.action == action)
    if admin_name:
        query = query.filter(AdminOpLog.admin_name == admin_name)
    total = query.count()
    items = query.offset((page - 1) * page_size).limit(page_size).all()
    return {
        "total": total,
        "items": [
            {
                "id": o.id,
                "admin_name": o.admin_name,
                "action": o.action,
                "target_type": o.target_type,
                "target_id": o.target_id,
                "detail": o.detail,
                "created_at": o.created_at.isoformat(),
            }
            for o in items
        ],
    }


# ---------------------------------------------------------------------------
# Scheduler bootstrap (starts when the app boots)
# ---------------------------------------------------------------------------


@router.on_event("startup")
def _boot_scheduler() -> None:
    ws.start_scheduler()
