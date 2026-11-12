"""Admin API + course-generation pipeline tests."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.models import AdminRole, AdminUser, Course, User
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


def test_admin_requires_auth(client):
    http, _ = client
    assert http.get("/admin/courses").status_code == 401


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

    # update + fetch detail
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
    assert upd.status_code == 200
    assert upd.json()["published"] is True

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
