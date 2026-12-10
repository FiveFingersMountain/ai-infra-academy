"""Chapter tickets must enforce both purchase and membership, including on reuse."""
from datetime import datetime
from pathlib import Path
import importlib.util

from app.deps import get_current_user
from app.main import app
from app.models import Entitlement, EntitlementSource
from app.routers import coursepack
from .test_coursepack import coursepack_client


def test_chapter_download_is_private_scoped_and_revocable(coursepack_client, tmp_path, monkeypatch):
    http, db, user, course = coursepack_client
    course.slug = "rag-production"
    db.commit()
    monkeypatch.setattr(coursepack, "PRODUCTS", tmp_path)
    (tmp_path / "chapters").mkdir()
    content = b"PRIVATE_CHAPTER_BODY_AND_DIAGRAMS"
    (tmp_path / "chapters/revised-rag-step-01-full.zip").write_bytes(content)
    base = "/learning/coursepack/rag-production"
    request = base + "/download-link?edition=chapter&unit=revised-rag-step-01"
    assert http.post(request).status_code == 401
    app.dependency_overrides[get_current_user] = lambda: user
    assert http.post(request).status_code == 403
    grant = Entitlement(user_id=user.id, course_id=course.id, source=EntitlementSource.PURCHASE)
    db.add(grant)
    db.commit()
    url = http.post(request).json()["url"]
    response = http.get(url + "&unit=revised-p4-step-01&edition=coursepack")
    assert response.status_code == 200 and response.content == content
    assert response.headers["cache-control"] == "private, no-store"
    assert response.headers["referrer-policy"] == "no-referrer"
    for unit in ["revised-p4-step-01", "../../private", "", "not-a-chapter"]:
        assert http.post(base + "/download-link", params={"edition": "chapter", "unit": unit}).status_code == 404
    grant.revoked_at = datetime.utcnow()
    db.commit()
    assert http.get(url).status_code == 403


def test_unbuilt_chapter_fails_explicitly(coursepack_client, tmp_path, monkeypatch):
    http, db, user, course = coursepack_client
    course.slug = "rag-production"
    course.price_cents = 0
    db.commit()
    app.dependency_overrides[get_current_user] = lambda: user
    monkeypatch.setattr(coursepack, "PRODUCTS", tmp_path)
    response = http.post("/learning/coursepack/rag-production/download-link?edition=chapter&unit=revised-rag-step-01")
    assert response.status_code == 503


def test_offline_reader_escapes_content_and_preserves_quiz_answer_ids():
    script = Path(__file__).resolve().parents[2] / "scripts/package_chapter_delivery.py"
    spec = importlib.util.spec_from_file_location("chapter_packager", script)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    source = '''# <script>alert(1)</script>

[bad](javascript:alert) and [source](https://example.com/reference)

```course-quiz
[{"prompt":"选择必要条件","options":[{"id":"A","text":"质量"},{"id":"B","text":"隔离"},{"id":"C","text":"截图"}],"answers":["A","B"],"correct":"两项均需证据","wrong":{"C":"截图不足"}}]
```
'''
    result = module.render(source, {}, {}, [])
    assert "<script>" not in result and "&lt;script&gt;" in result
    assert 'href="javascript:' not in result
    assert 'href="https://example.com/reference"' in result
    assert "A · 质量、B · 隔离" in result
    assert "两项均需证据" in result and "<details>" in result
