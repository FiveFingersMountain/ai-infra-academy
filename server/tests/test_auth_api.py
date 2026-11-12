"""API-level tests: auth flow, course catalog, play permission gate."""

from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.models import Chapter, Course, Lesson, User


@pytest.fixture
def client():
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,  # share one in-memory DB across sessions/threads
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
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db
    try:
        yield TestClient(app), session
    finally:
        app.dependency_overrides.clear()
        session.close()


def _seed_published_course(session) -> Course:
    course = Course(
        slug="agent-rag-101",
        title="Agent & RAG 实战",
        price_cents=99000,
        published=True,
    )
    session.add(course)
    session.flush()
    chapter = Chapter(course_id=course.id, title="第一章", sort=0)
    session.add(chapter)
    session.flush()
    preview = Lesson(
        chapter_id=chapter.id, title="试听：课程导览", is_free_preview=True, duration_s=300
    )
    paid = Lesson(
        chapter_id=chapter.id, title="1.1 Agent 原理", video_file_id="vod-file-1", duration_s=1200
    )
    session.add_all([preview, paid])
    session.commit()
    return course


def test_healthz(client):
    http, _ = client
    assert http.get("/healthz").status_code == 200


def test_sms_login_flow(client):
    http, session = client
    resp = http.post("/auth/sms-code", json={"phone": "13800000002"})
    assert resp.status_code == 200
    code = resp.json()["debug_code"]

    resp = http.post("/auth/login", json={"phone": "13800000002", "code": code})
    assert resp.status_code == 200
    body = resp.json()
    assert body["is_new_user"] is True
    assert body["access_token"]

    # wrong code rejected
    resp = http.post("/auth/login", json={"phone": "13800000002", "code": "000000"})
    assert resp.status_code == 400


def test_course_catalog_shows_free_preview_but_hides_fileid(client):
    http, session = client
    _seed_published_course(session)
    resp = http.get("/courses/agent-rag-101")
    assert resp.status_code == 200
    payload = resp.json()
    lessons = payload["chapters"][0]["lessons"]
    assert lessons[0]["is_free_preview"] is True
    assert all("video_file_id" not in lesson for lesson in lessons)
    assert lessons[1]["has_video"] is True

    # unpublished course is invisible
    draft = Course(slug="secret", title="未发布", published=False)
    session.add(draft)
    session.commit()
    assert http.get("/courses/secret").status_code == 404


def test_play_permission_gate(client):
    http, session = client
    course = _seed_published_course(session)
    http.post("/auth/sms-code", json={"phone": "13800000003"})
    code = None
    from app.routers.auth import _code_store

    code = _code_store["13800000003"]
    token = http.post("/auth/login", json={"phone": "13800000003", "code": code}).json()[
        "access_token"
    ]
    headers = {"Authorization": f"Bearer {token}"}

    lessons = http.get("/courses/agent-rag-101").json()["chapters"][0]["lessons"]
    preview_id = lessons[0]["id"]
    paid_id = lessons[1]["id"]

    # free preview accessible without purchase
    assert http.get(f"/learning/lessons/{preview_id}/play-url", headers=headers).status_code == 200
    # paid lesson blocked before purchase
    assert http.get(f"/learning/lessons/{paid_id}/play-url", headers=headers).status_code == 403
    # anonymous access blocked even for preview
    assert http.get(f"/learning/lessons/{preview_id}/play-url").status_code == 401


def test_progress_completion_rule(client):
    http, session = client
    course = _seed_published_course(session)
    from app.routers.auth import _code_store

    http.post("/auth/sms-code", json={"phone": "13800000004"})
    token = http.post(
        "/auth/login",
        json={"phone": "13800000004", "code": _code_store["13800000004"]},
    ).json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    lesson_id = http.get("/courses/agent-rag-101").json()["chapters"][0]["lessons"][0]["id"]

    resp = http.post(
        "/learning/progress",
        headers=headers,
        json={"lesson_id": lesson_id, "position_s": 100, "duration_s": 300},
    )
    assert resp.json()["completed"] is False

    resp = http.post(
        "/learning/progress",
        headers=headers,
        json={"lesson_id": lesson_id, "position_s": 280, "duration_s": 300},
    )
    assert resp.json()["completed"] is True
