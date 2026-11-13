"""云环境（workspaces）核心冒烟测试。

覆盖学员侧启动/购买校验/幂等/状态机/心跳/越权，管理员侧配额加购/成本看板/
告警/一键回收，以及调度器 tick 的计费与闲置挂起（LocalProvider 纯模拟，无云依赖）。

注意：用 `TestClient(app)` 而不进 with 上下文，避免触发 startup 的调度线程
（调度线程用 SessionLocal 直连真实库，会破坏测试隔离）。
"""

from datetime import datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.models import AdminRole, AdminUser, Course, Entitlement, EntitlementSource, User
from app.models_workspaces import (
    VendorKind,
    Workspace,
    WorkspaceLedger,
    WorkspacePool,
    WsStatus,
)
from app.services import workspaces as ws
from app.services.auth import hash_password


@pytest.fixture
def client():
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    session = factory()

    def override_get_db():
        try:
            yield session
            session.commit()
        except Exception:
            session.rollback()
            raise

    app.dependency_overrides[get_db] = override_get_db
    try:
        yield TestClient(app), session
    finally:
        app.dependency_overrides.clear()
        session.close()


@pytest.fixture
def admin_headers(client):
    http, session = client
    session.add(
        AdminUser(username="owner", password_hash=hash_password("secret123"), role=AdminRole.OWNER)
    )
    session.commit()
    resp = http.post("/admin/login", json={"username": "owner", "password": "secret123"})
    assert resp.status_code == 200
    return {"Authorization": f"Bearer {resp.json()['access_token']}"}


@pytest.fixture
def courses(client):
    _, session = client
    gpu = Course(slug="rag-production", title="RAG 从入门到生产", price_cents=9900)
    gpu2 = Course(slug="g2-prep-camp", title="大学先修", price_cents=9900)
    cpu = Course(slug="ai-infra-fieldguide", title="图解手册", price_cents=0)
    session.add_all([gpu, gpu2, cpu])
    session.flush()
    # 保证 GPU 池容量充足，避免测试期间排队
    session.add(WorkspacePool(vendor="nvidia", running_limit=30))
    session.commit()
    return {c.slug: c.id for c in (gpu, gpu2, cpu)}


@pytest.fixture
def learner_headers(client, courses):
    """登录学员（返回 headers）。"""
    http, _ = client
    return _register(http, "13800000001")


@pytest.fixture
def other_headers(client, courses):
    http, session = client
    return _register(http, "13800000002")


def _register(http, phone: str) -> dict:
    code = http.post("/auth/sms-code", json={"phone": phone}).json()["debug_code"]
    token = http.post("/auth/login", json={"phone": phone, "code": code}).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def _buy(session, user_id: int, course_id: int) -> None:
    session.add(Entitlement(user_id=user_id, course_id=course_id, source=EntitlementSource.PURCHASE))
    session.commit()


# ---------------------------------------------------------------------------
# 学员侧
# ---------------------------------------------------------------------------


def test_plans_listed(client):
    http, _ = client
    r = http.get("/workspaces/plans")
    assert r.status_code == 200
    slugs = [p["course_slug"] for p in r.json()]
    assert "rag-production" in slugs and "ai-infra-fieldguide" in slugs
    r = http.get("/workspaces/plans/rag-production")
    assert r.status_code == 200
    assert r.json()["gpu_minutes"] == 240


def test_start_gpu_requires_purchase(client, learner_headers, courses):
    http, _ = client
    r = http.post(
        "/workspaces/start", headers=learner_headers, json={"course_slug": "rag-production"}
    )
    assert r.status_code == 400  # GPU 环境随课程购买开通


def test_start_gpu_after_purchase_and_idempotent(client, learner_headers, courses):
    http, session = client
    user = session.query(User).filter_by(phone="13800000001").one()
    _buy(session, user.id, courses["rag-production"])
    r = http.post(
        "/workspaces/start", headers=learner_headers, json={"course_slug": "rag-production"}
    )
    assert r.status_code == 200
    p = r.json()
    assert p["vendor"] == "nvidia"
    assert p["status"] in ("starting", "running")
    assert p["granted_minutes"] > 0
    # 幂等：再次 start 返回同一个工作区
    r2 = http.post(
        "/workspaces/start", headers=learner_headers, json={"course_slug": "rag-production"}
    )
    assert r2.status_code == 200 and r2.json()["id"] == p["id"]


def test_start_cpu_free_no_purchase(client, learner_headers, courses):
    http, _ = client
    r = http.post(
        "/workspaces/start", headers=learner_headers, json={"course_slug": "ai-infra-fieldguide"}
    )
    assert r.status_code == 200
    assert r.json()["vendor"] == "cpu"


def test_quota_exhausted_blocks_gpu_start(client, learner_headers, courses):
    http, session = client
    user = session.query(User).filter_by(phone="13800000001").one()
    _buy(session, user.id, courses["g2-prep-camp"])
    # 已用尽的实例（非 active 状态，走新建路径，但额度已用光）
    session.add(
        Workspace(
            user_id=user.id,
            course_slug="g2-prep-camp",
            vendor=VendorKind.NVIDIA,
            status=WsStatus.STOPPED,
            granted_minutes=480,
            used_minutes=480,
            cost_cents=1440,
        )
    )
    session.commit()
    r = http.post(
        "/workspaces/start", headers=learner_headers, json={"course_slug": "g2-prep-camp"}
    )
    assert r.status_code == 400
    assert "额度" in r.json()["detail"]


def test_owner_only_ops(client, learner_headers, other_headers, courses):
    http, session = client
    user = session.query(User).filter_by(phone="13800000001").one()
    _buy(session, user.id, courses["rag-production"])
    p = http.post(
        "/workspaces/start", headers=learner_headers, json={"course_slug": "rag-production"}
    ).json()
    wid = p["id"]
    # 他人操作越权
    assert http.post(f"/workspaces/{wid}/pause", headers=other_headers).status_code == 404
    assert http.post(f"/workspaces/{wid}/stop", headers=other_headers).status_code == 404
    # 本人可以
    assert http.post(f"/workspaces/{wid}/pause", headers=learner_headers).status_code == 200
    assert http.post(f"/workspaces/{wid}/stop", headers=learner_headers).status_code == 200


def test_state_machine(client, learner_headers, courses):
    http, session = client
    user = session.query(User).filter_by(phone="13800000001").one()
    _buy(session, user.id, courses["rag-production"])
    p = http.post(
        "/workspaces/start", headers=learner_headers, json={"course_slug": "rag-production"}
    ).json()
    wid = p["id"]
    # 启动中 -> 暂停
    r = http.post(f"/workspaces/{wid}/pause", headers=learner_headers)
    assert r.status_code == 200 and r.json()["status"] == "paused"
    # 暂停 -> 恢复运行
    r = http.post(f"/workspaces/{wid}/resume", headers=learner_headers)
    assert r.status_code == 200 and r.json()["status"] in ("running", "queued")
    # 停止
    r = http.post(f"/workspaces/{wid}/stop", headers=learner_headers)
    assert r.status_code == 200 and r.json()["status"] == "stopped"
    # 重置回到启动路径
    r = http.post(f"/workspaces/{wid}/reset", headers=learner_headers)
    assert r.status_code == 200 and r.json()["status"] in ("starting", "queued", "running")


def test_heartbeat_updates_last_heartbeat(client, learner_headers, courses):
    http, session = client
    user = session.query(User).filter_by(phone="13800000001").one()
    _buy(session, user.id, courses["rag-production"])
    p = http.post(
        "/workspaces/start", headers=learner_headers, json={"course_slug": "rag-production"}
    ).json()
    wid = p["id"]
    r = http.post(f"/workspaces/{wid}/heartbeat", headers=learner_headers)
    assert r.status_code == 200
    row = session.get(Workspace, wid)
    assert row.last_heartbeat_at is not None


# ---------------------------------------------------------------------------
# 管理员侧
# ---------------------------------------------------------------------------


def test_admin_overview_and_quota_adjust(client, admin_headers, learner_headers, courses):
    http, session = client
    user = session.query(User).filter_by(phone="13800000001").one()
    _buy(session, user.id, courses["rag-production"])
    http.post(
        "/workspaces/start", headers=learner_headers, json={"course_slug": "rag-production"}
    )
    ov = http.get("/admin/workspaces/overview", headers=admin_headers)
    assert ov.status_code == 200
    assert ov.json()["totals"]["workspaces"] >= 1
    # 加购 120 分钟
    r = http.post(
        "/admin/workspaces/quotas/adjust",
        headers=admin_headers,
        json={"user_id": user.id, "course_slug": "rag-production", "delta_minutes": 120, "reason": "test"},
    )
    assert r.status_code == 200
    adj = r.json()
    assert adj["effective_quota_minutes"] == 240 + 120
    assert adj["remaining_minutes"] == adj["effective_quota_minutes"] - adj["used_minutes"]
    quotas = http.get("/admin/workspaces/quotas", headers=admin_headers).json()
    grants = [g for g in quotas["recent_grants"] if g["user_id"] == user.id]
    assert grants and grants[0]["delta_minutes"] == 120
    courses_row = next(c for c in quotas["courses"] if c["course_slug"] == "rag-production")
    assert courses_row["baseline_minutes"] == 240


def test_cost_dashboard_and_alerts(client, admin_headers, learner_headers, courses):
    http, session = client
    user = session.query(User).filter_by(phone="13800000001").one()
    _buy(session, user.id, courses["rag-production"])
    p = http.post(
        "/workspaces/start", headers=learner_headers, json={"course_slug": "rag-production"}
    ).json()
    wid = p["id"]
    row = session.get(Workspace, wid)
    row.status = WsStatus.RUNNING
    row.started_at = datetime.utcnow()
    row.last_heartbeat_at = datetime.utcnow()
    session.add(
        WorkspaceLedger(
            workspace_id=wid, user_id=user.id, course_slug="rag-production",
            kind="gpu", vendor=VendorKind.NVIDIA, minutes=10, cost_cents=15,
            bucket_date=datetime.utcnow().strftime("%Y-%m-%d"),
        )
    )
    session.commit()
    costs = http.get("/admin/workspaces/costs", headers=admin_headers).json()
    assert costs["series"]["daily"][-1][0] == datetime.utcnow().strftime("%Y-%m-%d")
    assert costs["series"]["daily"][-1][1] >= 15
    assert any(v == "nvidia" for v, _ in costs["series"]["by_vendor"])
    # 告警规则生命周期
    rule = http.post(
        "/admin/workspaces/alerts", headers=admin_headers,
        json={"name": "单人日超限", "scope": "user_day", "threshold_cents": 500},
    ).json()
    rule_id = rule["id"]
    assert http.post(f"/admin/workspaces/alerts/{rule_id}/toggle", headers=admin_headers).json()["enabled"] is False
    assert http.post(f"/admin/workspaces/alerts/{rule_id}/toggle", headers=admin_headers).json()["enabled"] is True


def test_admin_recycle_now(client, admin_headers, learner_headers, courses):
    http, session = client
    user = session.query(User).filter_by(phone="13800000001").one()
    _buy(session, user.id, courses["rag-production"])
    p = http.post(
        "/workspaces/start", headers=learner_headers, json={"course_slug": "rag-production"}
    ).json()
    wid = p["id"]
    row = session.get(Workspace, wid)
    row.status = WsStatus.RUNNING
    session.commit()
    # 按课程一键"下课"（stop 保留数据卷）
    r = http.post(
        "/admin/workspaces/recycle-now?course_slug=rag-production&mode=stop",
        headers=admin_headers,
    )
    assert r.status_code == 200
    assert r.json()["stopped"] >= 1
    assert session.get(Workspace, wid).status == WsStatus.STOPPED


# ---------------------------------------------------------------------------
# 调度器 tick：计费 / 闲置挂起（service 级，不起线程）
# ---------------------------------------------------------------------------


def test_tick_bills_running_and_suspends_idle(client, courses):
    http, session = client
    user = User(phone="13800000003")
    session.add(user)
    session.flush()
    # 固定时刻，避开 RECYCLE_HOUR=7 的强制回收窗口
    now = datetime(2026, 1, 15, 12, 0, 0)
    # 一个活跃 RUNNING：最近有心跳 -> 计费但保留
    active = Workspace(
        user_id=user.id, course_slug="rag-production", vendor=VendorKind.NVIDIA,
        flavor="b1.gpu-24g", status=WsStatus.RUNNING,
        started_at=now, last_heartbeat_at=now,
        granted_minutes=480, used_minutes=0,
    )
    # 一个闲置 RUNNING：心跳 3 小时前 -> 计费后被闲置挂起
    idle = Workspace(
        user_id=user.id, course_slug="g2-prep-camp", vendor=VendorKind.NVIDIA,
        flavor="b1.gpu-24g", status=WsStatus.RUNNING,
        started_at=now - timedelta(hours=4), last_heartbeat_at=now - timedelta(hours=3),
        granted_minutes=480, used_minutes=0,
    )
    session.add_all([active, idle])
    session.commit()

    result = ws.tick(session, now)
    assert result["billed_minutes"] >= 2
    assert result["auto_paused"] >= 1
    assert session.get(Workspace, idle.id).status == WsStatus.PAUSED
    assert session.get(Workspace, active.id).status == WsStatus.RUNNING
    # 账本记录（bill_minutes 内部用真实时钟写 bucket_date）
    minutes = session.query(WorkspaceLedger).filter(
        WorkspaceLedger.bucket_date == datetime.utcnow().strftime("%Y-%m-%d")
    ).all()
    assert sum(m.minutes for m in minutes) >= 2
