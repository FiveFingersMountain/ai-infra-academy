"""Admin API + course-generation pipeline tests."""

from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.config import settings
from app.main import app
from app.models import AdminRole, AdminUser, Course, OrderStatus, PayChannel, SupportNotification, User
from app.services import orders
from app.services import support_notifications
from app.services.auth import hash_password
from app.services.coursegen import (
    ContentPoint,
    FixedTemplate,
    KeywordExtractionRule,
    SourceItem,
    import_outline,
)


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
    return {"Authorization": f"Bearer {resp.json()['access_token']}"}


def test_admin_login_rejects_wrong_password(client):
    http, session = client
    session.add(
        AdminUser(username="o2", password_hash=hash_password("right"), role=AdminRole.OPS)
    )
    session.commit()
    resp = http.post("/admin/login", json={"username": "o2", "password": "wrong"})
    assert resp.status_code == 401


def test_password_change_invalidates_existing_admin_sessions(client, admin_headers):
    http, _ = client
    response = http.post("/admin/password", headers=admin_headers, json={
        "current_password": "secret123", "new_password": "a-longer-new-password-2026",
    })
    assert response.status_code == 200
    assert http.get("/admin/me", headers=admin_headers).status_code == 401
    login = http.post("/admin/login", json={"username": "owner", "password": "a-longer-new-password-2026"})
    assert login.status_code == 200
    new_headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
    assert http.get("/admin/me", headers=new_headers).status_code == 200


def test_admin_requires_auth(client):
    http, _ = client
    assert http.get("/admin/courses").status_code == 401


def test_support_request_is_idempotent_and_visible_to_operators(client, admin_headers):
    http, _ = client
    ticket = str(uuid4())
    payload = {
        "id": ticket, "topic": "team", "course": "workbuddy-camp", "audience": "team",
        "contact": "pilot@example.com", "message": "想为运营团队试点销售周报。", "consent": True,
    }
    route = "/support/requests"
    inbox = "/admin/support/requests"
    assert http.post(route, json={**payload, "consent": False}).status_code == 422
    assert http.post(route, json={**payload, "contact": "bad"}).status_code == 422
    assert http.post(route, json=payload).json() == {"id": ticket}
    assert http.post(route, json=payload).json() == {"id": ticket}
    assert http.post(route, json={**payload, "message": "different request"}).status_code == 409
    assert http.get(inbox).status_code == 401

    ta = AdminUser(username="teacher", password_hash=hash_password("teacher-password"), role=AdminRole.TA)
    client[1].add(ta)
    client[1].commit()
    token = http.post("/admin/login", json={"username": "teacher", "password": "teacher-password"}).json()["access_token"]
    assert http.get(inbox, headers={"Authorization": f"Bearer {token}"}).status_code == 403

    response = http.get(inbox, headers=admin_headers)
    assert response.headers["cache-control"] == "no-store"
    assert response.json()["total"] == 1
    assert response.json()["items"][0]["contact"] == payload["contact"]
    assert http.patch(f"{inbox}/{ticket}/handle", headers=admin_headers).json()["handled"]
    assert http.get(inbox, headers=admin_headers).json()["total"] == 0
    assert http.get(f"{inbox}?handled=true", headers=admin_headers).json()["total"] == 1


def test_support_notification_outbox_sends_redacted_mobile_link(client, monkeypatch):
    http, db = client
    monkeypatch.setattr(support_notifications, "SessionLocal", sessionmaker(bind=db.get_bind(), expire_on_commit=False))
    monkeypatch.setattr(settings, "support_wecom_webhook", "https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=test-secret")
    monkeypatch.setattr(settings, "support_admin_url", "https://academy.example/admin")
    ticket = str(uuid4())
    payload = {
        "id": ticket, "topic": "team", "course": "workbuddy-camp", "audience": "team",
        "contact": "pilot@example.com", "message": "有一段不应进入群通知的私密咨询正文", "consent": True,
    }
    assert http.post("/support/requests", json=payload).status_code == 201
    queued = db.get(SupportNotification, ticket)
    assert queued is not None and queued.sent_at is None
    sent = []
    monkeypatch.setattr(support_notifications, "_deliver", lambda items: sent.extend(items))
    support_notifications.dispatch_due()
    assert sent == [(ticket, "team")]
    db.expire_all()
    assert db.get(SupportNotification, ticket).sent_at is not None


def test_wecom_message_contains_only_topic_and_private_admin_link(monkeypatch):
    monkeypatch.setattr(settings, "support_wecom_webhook", "https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=test-secret")
    monkeypatch.setattr(settings, "support_admin_url", "https://academy.example/admin")
    captured = {}

    class Response:
        def raise_for_status(self):
            return None

        def json(self):
            return {"errcode": 0}

    class Client:
        def __init__(self, **kwargs):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def post(self, url, json):
            captured["url"] = url
            captured["message"] = json["markdown"]["content"]
            return Response()

    monkeypatch.setattr(support_notifications.httpx, "Client", Client)
    ticket = str(uuid4())
    support_notifications._deliver([(ticket, "team")])
    assert ticket in captured["message"]
    assert "academy.example/admin?tab=support" in captured["message"]
    assert "pilot@example.com" not in captured["message"]
    assert "私密咨询正文" not in captured["message"]
    assert "test-secret" not in captured["message"]


def test_production_refund_record_requires_merchant_reference(client, admin_headers, monkeypatch):
    http, db = client
    monkeypatch.setattr(settings, "environment", "prod")
    learner = User(phone="13800001234")
    course = Course(slug="refund-test", title="Refund Test")
    db.add_all([learner, course])
    db.flush()
    order = orders.create_order(db, learner.id, course.id, 9900, PayChannel.WECHAT)
    orders.apply_payment(db, order.order_no, "trade-test")
    db.commit()

    path = f"/admin/orders/{order.order_no}/refund"
    assert http.post(path, headers=admin_headers).status_code == 422
    assert order.status == OrderStatus.PAID
    payload = {"reference": "refund-test-123", "confirmed": True}
    response = http.post(path, headers=admin_headers, json=payload)
    assert response.json()["refund_reference"] == payload["reference"]
    assert response.json()["status"] == "refunded"
    assert http.post(path, headers=admin_headers, json=payload).status_code == 200


def test_course_crud_flow(client, admin_headers):
    http, _ = client
    create = http.post(
        "/admin/courses",
        headers=admin_headers,
        json={"slug": "rag-201", "title": "RAG 进阶", "price_cents": 199000},
    )
    assert create.status_code == 200
    course_id = create.json()["id"]
    assert create.json()["published"] is False

    # duplicate slug rejected
    dup = http.post(
        "/admin/courses",
        headers=admin_headers,
        json={"slug": "rag-201", "title": "x", "price_cents": 1},
    )
    assert dup.status_code == 400

    # An edit cannot publish directly; publishing requires the review flow.
    upd = http.patch(
        f"/admin/courses/{course_id}",
        headers=admin_headers,
        json={
            "slug": "rag-201",
            "title": "RAG 进阶（2026 版）",
            "price_cents": 199000,
            "published": True,
        },
    )
    assert upd.status_code == 409

    saved = http.patch(
        f"/admin/courses/{course_id}", headers=admin_headers,
        json={"slug": "rag-201", "title": "RAG 进阶（2026 版）", "price_cents": 199000, "published": False},
    )
    assert saved.status_code == 200

    submit = http.post(f"/admin/courses/{course_id}/submit-review", headers=admin_headers, json={"note": "内容和价格已核对"})
    assert submit.status_code == 200
    decision = http.post(f"/admin/courses/{course_id}/review", headers=admin_headers, json={"decision": "approve", "note": "审核通过"})
    assert decision.status_code == 200
    assert decision.json()["published"] is True

    detail = http.get(f"/admin/courses/{course_id}", headers=admin_headers)
    assert detail.status_code == 200
    assert detail.json()["title"] == "RAG 进阶（2026 版）"

    # now visible publicly
    assert http.get("/courses/rag-201").status_code == 200


def test_dashboard_metrics(client, admin_headers):
    http, session = client
    session.add(User(phone="13800000009"))
    session.commit()
    resp = http.get("/admin/dashboard", headers=admin_headers)
    assert resp.status_code == 200
    totals = resp.json()["totals"]
    assert totals["users"] >= 1
    assert "series" in resp.json()


def test_learners_listing(client, admin_headers):
    http, session = client
    session.add(User(phone="13800000010"))
    session.commit()
    resp = http.get("/admin/learners", headers=admin_headers)
    assert resp.status_code == 200
    assert resp.json()["total"] >= 1
    assert any(item["phone"] == "13800000010" for item in resp.json()["items"])


# ---------------------------------------------------------------------------
# coursegen pipeline (unit level, no network)
# ---------------------------------------------------------------------------


def test_keyword_extraction_groups_by_tag():
    rule = KeywordExtractionRule(
        {
            "rag": ["检索", "embedding", "r a g"],
            "agent": ["agent", "工具调用", "react"],
        }
    )
    items = [
        SourceItem(title="向量检索入门", body="embedding 与检索"),
        SourceItem(title="Agent 循环", body="ReAct 工具调用"),
        SourceItem(title="杂谈", body="无关"),
    ]
    points = rule.extract(items)
    assert points[0].tags == ["rag"]
    assert points[1].tags == ["agent"]
    assert points[2].tags == ["general"]  # no match -> general bucket


def test_fixed_template_builds_outline():
    # Chapter order follows the declaration order of chapter_by_tag.
    template = FixedTemplate(
        {"agent": "第一章 Agent 核心", "rag": "第二章 RAG 实战"}, "附录"
    )
    points = [
        ContentPoint(topic="Agent 循环", detail="...", tags=["agent"]),
        ContentPoint(topic="召回策略", detail="...", tags=["rag"]),
        ContentPoint(topic="其他", detail="...", tags=["general"]),
    ]
    outline = template.build(
        points,
        {"title": "大模型实战", "slug": "llm-101", "price_cents": 99000, "tags": ["AI"]},
    )
    assert outline.slug == "llm-101"
    assert [ch.title for ch in outline.chapters] == ["第一章 Agent 核心", "第二章 RAG 实战", "附录"]


def test_import_outline_is_idempotent_and_draft(client):
    _, session = client
    outline = FixedTemplate({"agent": "第一章"}, "附录").build(
        [ContentPoint(topic="A1", detail="d1", tags=["agent"])],
        {"title": "T", "slug": "gen-1", "price_cents": 0},
    )
    course = import_outline(session, outline)
    first_id = course.id
    again = import_outline(session, outline)
    assert again.id == first_id
    assert course.published is False
    # free preview lands on the very first lesson only
    from app.models import Chapter, Lesson

    ch = session.query(Chapter).filter(Chapter.course_id == course.id).one()
    lessons = (
        session.query(Lesson).filter(Lesson.chapter_id == ch.id).order_by(Lesson.sort).all()
    )
    assert lessons[0].is_free_preview is True


def test_crawler_domain_whitelist_enforced():
    from app.services.crawler import PoliteWebAdapter

    adapter = PoliteWebAdapter()
    assert adapter._domain_ok("https://a.b.com/x", {"b.com"}) is True
    assert adapter._domain_ok("https://evil.com/x", {"b.com"}) is False
    assert adapter._domain_ok("https://a.b.com/x", {}) is False  # empty = deny all
    assert adapter._domain_ok("https://notb.com/x", {"b.com"}) is False  # suffix trap


def test_coursegen_endpoint_runs_with_stubbed_crawl(client, admin_headers, monkeypatch):
    http, _ = client

    class StubAdapter:
        async def afetch(self, spec):
            return [
                SourceItem(title="Agent 概览", body="agent 工具调用 react 循环"),
                SourceItem(title="检索增强", body="rag embedding 检索"),
            ]

    import app.services.crawler as crawler_mod
    import app.routers.coursegen as cg_router

    monkeypatch.setattr(cg_router, "PoliteWebAdapter", StubAdapter)

    resp = http.post(
        "/admin/coursegen/run",
        headers=admin_headers,
        json={
            "crawl": {"urls": ["https://example.com/a"], "allowed_domains": ["example.com"]},
            "topic_keywords": {
                "agent": ["agent", "react"],
                "rag": ["检索", "embedding"],
            },
            "chapter_by_tag": {"agent": "第一章 Agent", "rag": "第二章 RAG"},
            "meta": {
                "title": "生成课",
                "slug": "gen-test",
                "price_cents": 100,
                "tags": ["AI"],
            },
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["chapters"] == 2
    assert body["lessons"] == 2
    assert body["published"] is False

    preview = http.get("/admin/coursegen/courses/gen-test/preview-outline", headers=admin_headers)
    assert preview.status_code == 200
    assert preview.json()["title"] == "生成课"
