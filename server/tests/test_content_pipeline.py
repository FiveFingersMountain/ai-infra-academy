"""Content distribution pipeline: material CRUD, scheduling, publishing."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.models import AdminRole, AdminUser, ContentItem, Course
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
    return {"Authorization": f"Bearer {resp.json()['access_token']}"}


def _seed_course(session) -> Course:
    course = Course(
        slug="agent-rag-101",
        title="Agent & RAG 实战",
        price_cents=99000,
        published=True,
    )
    session.add(course)
    session.commit()
    return course


def test_material_crud_and_course_link(client, admin_headers):
    http, session = client
    course = _seed_course(session)
    created = http.post(
        "/admin/content/items",
        headers=admin_headers,
        json={"title": "Agent 记忆机制", "platform": "wechat", "body": "正文", "course_id": course.id},
    )
    assert created.status_code == 200
    item = created.json()
    assert item["status"] == "draft" and item["course_id"] == course.id

    updated = http.patch(
        f"/admin/content/items/{item['id']}",
        headers=admin_headers,
        json={"title": "Agent 记忆机制（修订）", "platform": "xhs", "body": "新正文", "course_id": None},
    )
    assert updated.status_code == 200
    assert updated.json()["platform"] == "xhs"

    listing = http.get("/admin/content/items", headers=admin_headers).json()
    assert listing["total"] == 1

    bad_course = http.post(
        "/admin/content/items",
        headers=admin_headers,
        json={"title": "x", "platform": "wechat", "course_id": 9999},
    )
    assert bad_course.status_code == 400


def test_schedule_then_publish_due_flow(client, admin_headers):
    http, session = client
    item = http.post(
        "/admin/content/items",
        headers=admin_headers,
        json={"title": "排期稿件", "platform": "wechat", "body": "正文"},
    ).json()
    scheduled = http.post(
        f"/admin/content/items/{item['id']}/schedule",
        headers=admin_headers,
        json={"scheduled_at": "2026-01-01T00:00:00"},
    )
    assert scheduled.status_code == 200
    assert scheduled.json()["status"] == "scheduled"

    # future schedule is not due
    future = http.post(
        f"/admin/content/items/{item['id']}/schedule",
        headers=admin_headers,
        json={"scheduled_at": "2999-01-01T00:00:00"},
    )
    assert future.json()["status"] == "scheduled"
    due_guard = http.post("/admin/content/publish-due", headers=admin_headers)
    assert due_guard.status_code == 400  # requires confirm
    due = http.post("/admin/content/publish-due?confirm=true", headers=admin_headers).json()
    assert due["attempted"] == 0  # future item untouched

    # re-schedule into the past -> due
    http.post(
        f"/admin/content/items/{item['id']}/schedule",
        headers=admin_headers,
        json={"scheduled_at": "2026-01-01T00:00:00"},
    )
    due = http.post("/admin/content/publish-due?confirm=true", headers=admin_headers).json()
    assert due["attempted"] == 1 and due["published"] == 1
    assert due["results"][0]["external_id"].startswith("mock-")

    # idempotent: published item refuses re-publish
    again = http.post(f"/admin/content/items/{item['id']}/publish", headers=admin_headers)
    assert again.status_code == 409
    assert session.query(ContentItem).count() == 1


def test_publish_failure_keeps_status_and_reports_error(client, admin_headers, monkeypatch):
    from app.services import publisher as pub

    http, session = client
    item = http.post(
        "/admin/content/items",
        headers=admin_headers,
        json={"title": "会失败的稿件", "platform": "wechat", "body": "正文"},
    ).json()

    def boom(task):
        return pub.PublishResult(ok=False, error="wechat draft/add errcode=48001")

    monkeypatch.setattr(pub._PUBLISHERS["wechat"], "publish", boom)
    result = http.post(f"/admin/content/items/{item['id']}/publish", headers=admin_headers)
    assert result.status_code == 200
    assert result.json()["ok"] is False and "48001" in result.json()["error"]
    stored = session.query(ContentItem).filter(ContentItem.id == item["id"]).one()
    assert stored.status == "draft" and stored.published_url == ""


def test_published_items_are_immutable(client, admin_headers):
    http, session = client
    item = http.post(
        "/admin/content/items",
        headers=admin_headers,
        json={"title": "已发布", "platform": "bili", "body": "正文"},
    ).json()
    assert http.post(f"/admin/content/items/{item['id']}/publish", headers=admin_headers).json()["ok"]
    patched = http.patch(
        f"/admin/content/items/{item['id']}",
        headers=admin_headers,
        json={"title": "改名", "platform": "bili", "body": "正文"},
    )
    assert patched.status_code == 409


def test_requires_admin_role(client):
    http, _ = client
    assert http.get("/admin/content/items").status_code == 401
    learner_banned = http.post(
        "/admin/content/items",
        headers={"Authorization": "Bearer not-a-token"},
        json={"title": "x", "platform": "wechat"},
    )
    assert learner_banned.status_code == 401
