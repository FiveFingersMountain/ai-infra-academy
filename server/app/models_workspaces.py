"""Workspace environment platform domain models.

These tables back the "培训 + 线上实战环境" product:
- workspaces          : one sandbox per learner-course (GPU or CPU)
- workspace_ledger    : per-minute billing rows (cost statistics)
- workspace_quota_grants : admin top-ups to the baseline course quota
- workspace_pools     : per-vendor capacity limits (nvidia / ascend)
- cost_alert_rules    : cost thresholds the ops dashboard can configure
- cost_alert_events   : triggered alerts (acknowledgeable)

Kept in a separate module so `models.py` (committed baseline) stays untouched.
"""

from datetime import datetime
from enum import Enum

from sqlalchemy import (
    Boolean,
    DateTime,
    Enum as SAEnum,
    ForeignKey,
    Integer,
    String,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


def _now() -> datetime:
    return datetime.utcnow()


class WsStatus(str, Enum):
    QUEUED = "queued"          # waiting for capacity
    STARTING = "starting"      # provisioning on the cloud
    RUNNING = "running"        # billable / usable
    PAUSED = "paused"          # idle-suspended, volume snapshot kept
    STOPPED = "stopped"        # user-stopped, keeps data
    ERROR = "error"            # provisioning failed
    RECYCLED = "recycled"      # daily force recycle, data archived


class VendorKind(str, Enum):
    CPU = "cpu"
    NVIDIA = "nvidia"
    ASCEND = "ascend"


class Workspace(Base):
    __tablename__ = "workspaces"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    course_slug: Mapped[str] = mapped_column(String(64), index=True)
    title: Mapped[str] = mapped_column(String(200), default="")
    flavor: Mapped[str] = mapped_column(String(32), default="a1.cpu.small")
    vendor: Mapped[VendorKind] = mapped_column(SAEnum(VendorKind), default=VendorKind.CPU)
    image: Mapped[str] = mapped_column(String(200), default="")
    status: Mapped[WsStatus] = mapped_column(
        SAEnum(WsStatus), default=WsStatus.QUEUED, index=True
    )
    provider: Mapped[str] = mapped_column(String(32), default="local")  # local|tencent|huawei|aliyun
    instance_id: Mapped[str] = mapped_column(String(128), default="")
    access_url: Mapped[str] = mapped_column(String(500), default="")
    access_token: Mapped[str] = mapped_column(String(200), default="")
    region: Mapped[str] = mapped_column(String(32), default="")
    granted_minutes: Mapped[int] = mapped_column(Integer, default=0)
    used_minutes: Mapped[int] = mapped_column(Integer, default=0)
    cost_cents: Mapped[int] = mapped_column(Integer, default=0)
    start_count: Mapped[int] = mapped_column(Integer, default=0)
    start_failed: Mapped[int] = mapped_column(Integer, default=0)
    last_error: Mapped[str] = mapped_column(String(500), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_now)
    started_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    last_heartbeat_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    paused_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    recycled_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


class WorkspaceLedger(Base):
    """One row per billing event: a start attempt or a billed minute."""

    __tablename__ = "workspace_ledger"

    id: Mapped[int] = mapped_column(primary_key=True)
    workspace_id: Mapped[int] = mapped_column(ForeignKey("workspaces.id"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    course_slug: Mapped[str] = mapped_column(String(64), index=True)
    kind: Mapped[str] = mapped_column(String(16), default="gpu")  # cpu|gpu|start
    vendor: Mapped[VendorKind] = mapped_column(SAEnum(VendorKind), default=VendorKind.CPU)
    minutes: Mapped[int] = mapped_column(Integer, default=0)
    cost_cents: Mapped[int] = mapped_column(Integer, default=0)
    bucket_date: Mapped[str] = mapped_column(String(10), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_now)


class WorkspaceQuotaGrant(Base):
    __tablename__ = "workspace_quota_grants"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    course_slug: Mapped[str] = mapped_column(String(64), index=True)
    delta_minutes: Mapped[int] = mapped_column(Integer, default=0)
    reason: Mapped[str] = mapped_column(String(200), default="")
    operator: Mapped[str] = mapped_column(String(64), default="system")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_now)


class WorkspacePool(Base):
    __tablename__ = "workspace_pools"

    vendor: Mapped[str] = mapped_column(String(16), primary_key=True)  # cpu|nvidia|ascend
    running_limit: Mapped[int] = mapped_column(Integer, default=4)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=_now, onupdate=_now)


class SchedulerLease(Base):
    """调度器单例租约（防多 worker 重复计费）。

    多进程/多容器部署时，每个进程都会尝试运行计费/回收调度；用一行 DB 租约
    让同一时刻只有一个调度者生效。持有者每个 tick 续租，进程崩溃后租约到期，
    其他进程自动接管。
    """

    __tablename__ = "scheduler_lease"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)  # 固定为 1
    owner: Mapped[str] = mapped_column(String(128), default="")
    expires_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


class AdminOpLog(Base):
    """后台敏感操作审计：谁在何时对什么对象做了什么。

    开班 / 扩容 / 一键回收 / 强制停止 / 额度加购 / 告警变更等破坏性或
    涉钱操作必须留痕，运营与合规需要时可以回溯。
    """

    __tablename__ = "admin_op_logs"

    id: Mapped[int] = mapped_column(primary_key=True)
    admin_id: Mapped[int] = mapped_column(Integer, default=0)
    admin_name: Mapped[str] = mapped_column(String(64), default="")
    action: Mapped[str] = mapped_column(String(64), index=True)  # workspace.stop / pool.scale / quota.adjust ...
    target_type: Mapped[str] = mapped_column(String(32), default="")  # workspace|pool|quota|alert|class
    target_id: Mapped[str] = mapped_column(String(64), default="")
    detail: Mapped[str] = mapped_column(String(1000), default="")  # JSON 快照
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_now, index=True)


class CostAlertRule(Base):
    __tablename__ = "cost_alert_rules"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100), default="")
    scope: Mapped[str] = mapped_column(String(32), default="user_day")  # user_day|workspace|total_day
    threshold_cents: Mapped[int] = mapped_column(Integer, default=0)
    enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    notify_channel: Mapped[str] = mapped_column(String(32), default="console")  # console|webhook
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_now)


class CostAlertEvent(Base):
    __tablename__ = "cost_alert_events"

    id: Mapped[int] = mapped_column(primary_key=True)
    rule_id: Mapped[int] = mapped_column(ForeignKey("cost_alert_rules.id"), index=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    workspace_id: Mapped[int | None] = mapped_column(ForeignKey("workspaces.id"), nullable=True)
    amount_cents: Mapped[int] = mapped_column(Integer, default=0)
    message: Mapped[str] = mapped_column(String(500), default="")
    acknowledged: Mapped[bool] = mapped_column(Boolean, default=False)
    triggered_at: Mapped[datetime] = mapped_column(DateTime, default=_now)
