"""Ensure course content stays behind entitlements and import preserves learner data."""
import json
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.deps import get_current_user
from app.main import app
from app.models import Course, Chapter, Lesson, User, Entitlement, EntitlementSource, LessonProgress
from import_coursepack import import_pack
from app.routers import coursepack as coursepack_router


@pytest.fixture
def coursepack_client():
    engine=create_engine("sqlite:///:memory:",connect_args={"check_same_thread":False},poolclass=StaticPool)
    Base.metadata.create_all(engine)
    factory=sessionmaker(bind=engine,autoflush=False,expire_on_commit=False)
    with factory() as db:
        user=User(phone="13900000991");db.add(user);db.flush()
        course=Course(slug="test-private-course",title="Private",price_cents=9900,published=True)
        db.add(course);db.flush()
        chapter=Chapter(course_id=course.id,title="Unit",sort=1);db.add(chapter);db.flush()
        lesson=Lesson(chapter_id=chapter.id,title="Paid lesson",content_md="# PRIVATE_MARKER_123",is_free_preview=False)
        db.add(lesson);db.commit()
        app.dependency_overrides[get_db]=lambda:db
        try:yield TestClient(app),db,user,course
        finally:app.dependency_overrides.clear()


def test_coursepack_denies_anonymous_and_unpurchased(coursepack_client):
    http,db,user,course=coursepack_client
    url=f"/learning/coursepack/{course.slug}/download"
    assert http.get(url).status_code==401
    app.dependency_overrides[get_current_user]=lambda:user
    response=http.get(url)
    assert response.status_code==403
    assert b"PRIVATE_MARKER_123" not in response.content
    # The public catalog can reveal metadata, never the lesson body.
    assert "PRIVATE_MARKER_123" not in http.get(f"/courses/{course.slug}").text


def test_coursepack_grant_and_revocation(coursepack_client):
    http,db,user,course=coursepack_client
    app.dependency_overrides[get_current_user]=lambda:user
    grant=Entitlement(user_id=user.id,course_id=course.id,source=EntitlementSource.PURCHASE)
    db.add(grant);db.commit()
    response=http.get(f"/learning/coursepack/{course.slug}/download")
    assert response.status_code==200
    assert response.headers["cache-control"]=="private, no-store"
    with ZipFile(BytesIO(response.content)) as archive:
        assert "PRIVATE_MARKER_123" in archive.read("lessons/001.md").decode()
        assert not any(".." in name for name in archive.namelist())
    from datetime import datetime
    grant.revoked_at=datetime.utcnow();db.commit()
    assert http.get(f"/learning/coursepack/{course.slug}/download").status_code==403


def test_import_is_idempotent_and_keeps_prices_and_progress(coursepack_client):
    _,db,user,_=coursepack_client
    pack=json.loads((Path(__file__).resolve().parents[1]/"content/academy.json").read_text(encoding="utf-8"))
    spec=next(c for c in pack["courses"] if c["sku"]=="p1")
    subset={**pack,"courses":[spec]}
    import_pack(db,subset);db.flush()
    course=db.query(Course).filter_by(slug=spec["slug"]).one()
    course.price_cents=12345;course.published=False
    chapter=db.query(Chapter).filter_by(course_id=course.id).first()
    lesson=db.query(Lesson).filter_by(chapter_id=chapter.id).first()
    lesson.video_file_id="retained-vod"
    original_id=lesson.id
    progress=LessonProgress(user_id=user.id,lesson_id=lesson.id,position_s=42,completed=False)
    db.add(progress);db.flush()
    count=db.query(Lesson).count()
    import_pack(db,subset);db.flush()
    assert db.query(Lesson).count()==count
    assert db.get(Lesson,original_id).video_file_id=="retained-vod"
    assert db.get(Course,course.id).price_cents==12345
    assert db.get(Course,course.id).published is False
    assert db.query(LessonProgress).filter_by(lesson_id=original_id).one().position_s==42


def test_large_pdf_product_is_private_and_streams_ranges(coursepack_client,tmp_path,monkeypatch):
    http,db,user,course=coursepack_client
    course.slug="ai-infra-fieldguide";db.commit()
    monkeypatch.setattr(coursepack_router,"PRODUCTS",tmp_path)
    artifact=tmp_path/"ai-infra-fieldguide.zip"
    artifact.write_bytes(b"PRIVATE_PDF_ARCHIVE_CONTENT")
    url=f"/learning/coursepack/{course.slug}/download"
    assert http.get(url,headers={"Range":"bytes=0-9"}).status_code==401
    app.dependency_overrides[get_current_user]=lambda:user
    assert http.get(url).status_code==403
    grant=Entitlement(user_id=user.id,course_id=course.id,source=EntitlementSource.PURCHASE)
    db.add(grant);db.commit()
    response=http.get(url,headers={"Range":"bytes=0-9"})
    assert response.status_code==206
    assert response.content==artifact.read_bytes()[:10]
    assert response.headers["cache-control"]=="private, no-store"
    artifact.unlink()
    assert http.get(url).status_code==503
    from datetime import datetime
    grant.revoked_at=datetime.utcnow();db.commit()
    assert http.get(url).status_code==403


def test_standard_workbook_ticket_is_private_bound_and_revocable(coursepack_client,tmp_path,monkeypatch):
    from datetime import datetime
    http,db,user,course=coursepack_client
    course.slug='rag-production';db.commit()
    monkeypatch.setattr(coursepack_router,'PRODUCTS',tmp_path)
    content=b'%PDF-1.7 PRIVATE_STANDARD_WORKBOOK'
    (tmp_path/(course.slug+'-standard.pdf')).write_bytes(content)
    base=f'/learning/coursepack/{course.slug}'
    assert http.post(base+'/download-link?edition=standard').status_code==401
    app.dependency_overrides[get_current_user]=lambda:user
    assert http.post(base+'/download-link?edition=standard').status_code==403
    grant=Entitlement(user_id=user.id,course_id=course.id,source=EntitlementSource.PURCHASE)
    db.add(grant);db.commit()
    url=http.post(base+'/download-link?edition=standard').json()['url']
    response=http.get(url+'&edition=coursepack')
    assert response.status_code==200 and response.content==content
    assert response.headers['cache-control']=='private, no-store'
    assert response.headers['referrer-policy']=='no-referrer'
    other=http.post(base+'/download-link').json()['url']
    assert http.get(other+'&edition=standard').headers['content-type']=='application/zip'
    assert http.post(base+'/download-link?edition=../../private').status_code==422
    grant.revoked_at=datetime.utcnow();db.commit()
    assert http.get(url).status_code==403



def test_download_ticket_is_scoped_expires_and_rechecks_access(coursepack_client):
    from datetime import datetime,timedelta,timezone
    from jose import jwt
    from app.services.auth import create_access_token
    http,db,user,course=coursepack_client
    base=f"/learning/coursepack/{course.slug}"
    assert http.post(base+"/download-link").status_code==401
    app.dependency_overrides[get_current_user]=lambda:user
    assert http.post(base+"/download-link").status_code==403
    grant=Entitlement(user_id=user.id,course_id=course.id,source=EntitlementSource.PURCHASE)
    db.add(grant);db.commit()
    response=http.post(base+"/download-link")
    assert response.status_code==200 and response.headers["cache-control"]=="private, no-store"
    url=response.json()["url"]
    assert http.get(url).status_code==200
    assert http.get(url.replace(course.slug,"wrong-slug")).status_code==401
    assert http.get(base+"/file",params={"ticket":create_access_token(str(user.id))}).status_code==401
    expired=jwt.encode({"sub":str(user.id),"slug":course.slug,"aud":"coursepack-download","exp":datetime.now(timezone.utc)-timedelta(seconds=1)},coursepack_router.DOWNLOAD_KEY,algorithm="HS256")
    assert http.get(base+"/file",params={"ticket":expired}).status_code==401
    grant.revoked_at=datetime.now(timezone.utc).replace(tzinfo=None);db.commit()
    assert http.get(url).status_code==403
