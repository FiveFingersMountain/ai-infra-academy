"""运营数据分析端点测试（/admin/analytics/*）。

覆盖学员信息统计、学习情况、云环境（算力）运营看板与学员详情。
口径与实现一致：活跃=近 7 天有 updated_at 更新，停滞=超过 14 天无更新，
课程进度=完成节数/课程总节数；云环境用量/成本来自 workspaces + workspace_ledger。
"""

from datetime import datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.models import (
    AdminRole,
    AdminUser,
    Chapter,
    Course,
    Entitlement,
    EntitlementSource,
    Lesson,
    LessonProgress,
    Order,
    OrderStatus,
    PayChannel,
    User,
)
from app.models_workspaces import VendorKind, Workspace, WorkspaceLedger, WsStatus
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
    owner = AdminUser(
        username="owner", password_hash=hash_password("secret123"), role=AdminRole.OWNER
    )
    session.add(owner)
    session.commit()
    resp = http.post("/admin/login", json={"username": "owner", "password": "secret123"})
    assert resp.status_code == 200
    return {"Authorization": f"Bearer {resp.json()['access_token']}"}


@pytest.fixture
def seeded(client):
    """课程 c1(2节)/c2(1节)，学员 u1(活跃，购课) 与 u2(停滞)。"""
    _, session = client
    c1 = Course(slug="c1", title="课程一", price_cents=9900)
    c2 = Course(slug="c2", title="课程二", price_cents=0)
    session.add_all([c1, c2])
    session.flush()

    ch1 = Chapter(course_id=c1.id, title="第1章", sort=1)
    session.add(ch1)
    session.flush()
    l1 = Lesson(chapter_id=ch1.id, title="L1", sort=1)
    l2 = Lesson(chapter_id=ch1.id, title="L2", sort=2)
    ch2 = Chapter(course_id=c2.id, title="第2章", sort=1)
    session.add(ch2)
    session.flush()
    l3 = Lesson(chapter_id=ch2.id, title="L3", sort=1)
    session.add_all([l1, l2, l3])
    session.flush()

    u1 = User(phone="13800000001", nickname="小明")
    u2 = User(phone="13800000002", nickname="阿花")
    session.add_all([u1, u2])
    session.flush()

    # u1: 购课 c1，学完 2 节中的 1 节（今天更新）
    session.add(Entitlement(user_id=u1.id, course_id=c1.id, source=EntitlementSource.PURCHASE))
    session.add(LessonProgress(user_id=u1.id, lesson_id=l1.id, completed=True))
    session.add(
        LessonProgress(user_id=u1.id, lesson_id=l2.id, completed=False, position_s=120)
    )
    # u2: 在 c2 学过 1 节（完成），30 天前更新 -> 停滞
    session.add(
        LessonProgress(
            user_id=u2.id,
            lesson_id=l3.id,
            completed=True,
            updated_at=datetime.utcnow() - timedelta(days=30),
        )
    )
    # u1 订单（已支付）
    order = Order(
        user_id=u1.id,
        course_id=c1.id,
        order_no=f"A{c1.id}{u1.id}0001",
        amount_cents=9900,
        status=OrderStatus.PAID,
        channel=PayChannel.WECHAT,
        paid_at=datetime.utcnow(),
    )
    session.add(order)
    # u1 的 GPU 环境 + 当日计费账本
    ws = Workspace(
        user_id=u1.id,
        course_slug="c1",
        title="小明-GPU",
        vendor=VendorKind.NVIDIA,
        status=WsStatus.RUNNING,
        used_minutes=10,
        cost_cents=100,
        start_count=2,
        start_failed=0,
    )
    session.add(ws)
    session.flush()
    session.add(
        WorkspaceLedger(
            workspace_id=ws.id,
            user_id=u1.id,
            course_slug="c1",
            kind="gpu",
            vendor=VendorKind.NVIDIA,
            minutes=10,
            cost_cents=100,
            bucket_date=datetime.utcnow().strftime("%Y-%m-%d"),
        )
    )
    session.commit()
    return session


def test_learning_analytics(client, admin_headers, seeded):
    http, _ = client
    r = http.get("/admin/analytics/learning?days=30", headers=admin_headers)
    assert r.status_code == 200
    data = r.json()
    s = data["summary"]
    assert s["learners_owned"] == 1  # 只有 u1 购课
    assert s["learners_started"] == 2  # u1、u2 都有进度
    assert s["learners_active"] == 1  # 近 7 天仅 u1
    assert s["lessons_completed"] == 2  # l1 与 l3
    assert s["stale_count"] == 1  # u2
    # 按课程：c1 有 2 节，u1 完成 1 节
    by_slug = {c["course_slug"]: c for c in data["courses"]}
    assert by_slug["c1"]["lessons"] == 2
    assert by_slug["c1"]["started"] == 1
    assert by_slug["c1"]["completed"] == 0
    assert by_slug["c1"]["avg_progress"] == 0.5
    # 进度分布：u1 50% -> 50-74%，u2 100%
    bucket_map = {b["bucket"]: b["count"] for b in data["progress_buckets"]}
    assert bucket_map["50-74%"] == 1
    assert bucket_map["100%"] == 1
    # 每日活跃今天至少有 u1
    assert data["daily_active"][-1][0] == datetime.utcnow().strftime("%Y-%m-%d")
    assert data["daily_active"][-1][1] == 1
    # 停滞学员含 u2
    assert data["stale_learners"][0]["phone"] == "13800000002"


def test_workspace_analytics(client, admin_headers, seeded):
    http, _ = client
    r = http.get("/admin/analytics/workspaces?days=30", headers=admin_headers)
    assert r.status_code == 200
    data = r.json()
    t = data["totals"]
    assert t["workspaces"] == 1
    assert t["running"] == 1
    assert t["gpu_minutes"] == 10
    assert t["gpu_cost_cents"] == 100
    # 状态分布
    status_map = {s["status"]: s["count"] for s in data["status_distribution"]}
    assert status_map.get("running") == 1
    # 按课程与厂商
    assert data["by_course"][0]["course_slug"] == "c1"
    assert data["by_course"][0]["cost_cents"] == 100
    assert data["by_course"][0]["success_rate"] == 1.0
    assert data["by_vendor"][0]["vendor"] == "nvidia"
    assert data["by_vendor"][0]["cost_cents"] == 100
    # 每日趋势
    assert data["daily_usage_minutes"][-1][1] == 10
    assert data["daily_cost_cents"][-1][1] == 100


def test_learners_list_filters_and_search(client, admin_headers, seeded):
    http, _ = client
    r = http.get("/admin/analytics/learners", headers=admin_headers)
    assert r.status_code == 200
    data = r.json()
    assert data["total"] == 2
    assert data["page"] == 1
    # 活跃筛选只留 u1
    r = http.get("/admin/analytics/learners?active=active", headers=admin_headers)
    items = r.json()["items"]
    assert [u["id"] for u in items] == [1]
    assert items[0]["active"] is True
    # 停滞筛选只留 u2
    r = http.get("/admin/analytics/learners?active=stale", headers=admin_headers)
    items = r.json()["items"]
    assert [u["id"] for u in items] == [2]
    assert items[0]["stale"] is True
    # 未开始：无人（两人都有进度）
    r = http.get("/admin/analytics/learners?active=unstarted", headers=admin_headers)
    assert r.json()["total"] == 0
    # 手机号搜索
    r = http.get("/admin/analytics/learners?q=00000002", headers=admin_headers)
    items = r.json()["items"]
    assert [u["id"] for u in items] == [2]
    # 昵称搜索
    r = http.get("/admin/analytics/learners?q=%E5%B0%8F%E6%98%8E", headers=admin_headers)
    assert [u["id"] for u in r.json()["items"]] == [1]
    # 环境用量并入列表
    u1 = next(u for u in r.json()["items"] if u["id"] == 1)
    assert u1["ws_used_minutes"] == 10
    assert u1["ws_cost_cents"] == 100
    assert u1["ws_status"] == "running"


def test_learner_detail(client, admin_headers, seeded):
    http, _ = client
    r = http.get("/admin/analytics/learners/1", headers=admin_headers)
    assert r.status_code == 200
    data = r.json()
    assert data["user"]["phone"] == "13800000001"
    assert len(data["orders"]) == 1
    assert data["orders"][0]["status"] == "paid"
    assert len(data["courses"]) == 1
    c = data["courses"][0]
    assert c["course_slug"] == "c1"
    assert c["lessons"] == 2
    assert c["lessons_completed"] == 1
    assert c["progress"] == 0.5
    assert c["completed"] is False
    assert c["workspace"]["status"] == "running"
    assert c["workspace"]["cost_cents"] == 100


def test_analytics_requires_admin(client, seeded):
    http, _ = client
    for path in [
        "/admin/analytics/learning",
        "/admin/analytics/workspaces",
        "/admin/analytics/learners",
        "/admin/analytics/learners/1",
    ]:
        r = http.get(path)
        assert r.status_code == 401, path
