"""Exercise every refreshed learner lesson through real API authorization."""
import json
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from app.database import Base,get_db
from app.deps import get_optional_user,get_current_user
from app.main import app
from app.models import Course,Chapter,Lesson,User,Entitlement,EntitlementSource
from import_coursepack import import_pack

CONTENT=Path(__file__).resolve().parents[1]/'content'

@pytest.fixture
def refreshed_client():
    engine=create_engine('sqlite:///:memory:',connect_args={'check_same_thread':False},poolclass=StaticPool)
    Base.metadata.create_all(engine)
    with sessionmaker(bind=engine,expire_on_commit=False)() as db:
        pack=json.loads((CONTENT/'academy.json').read_text(encoding='utf-8'))
        import_pack(db,pack)
        viewer=User(phone='13900000994');db.add(viewer);db.commit()
        app.dependency_overrides[get_db]=lambda:db
        try:yield TestClient(app),db,viewer,pack
        finally:app.dependency_overrides.clear()
    engine.dispose()

def test_every_catalog_lesson_is_readable_with_correct_permissions(refreshed_client):
    http,db,viewer,pack=refreshed_client
    for spec in pack['courses']:
        if spec['sku']=='b1':continue
        course=db.query(Course).filter_by(slug=spec['slug']).one()
        public=http.get(f'/courses/{course.slug}')
        assert public.status_code==200
        assert 'content_md' not in public.text
        for mod in spec['modules']:
            chapter=db.query(Chapter).filter_by(course_id=course.id,title=mod['title']).one()
            for uid in mod['units']:
                meta=pack['units'][uid]
                lesson=db.query(Lesson).filter_by(chapter_id=chapter.id,title=meta['title']).one()
                url=f'/learning/lessons/{lesson.id}/play-url'
                app.dependency_overrides[get_optional_user]=lambda:None
                response=http.get(url)
                assert response.status_code==(200 if meta['free'] else 401),(course.slug,uid,response.text)
                if not meta['free']:
                    app.dependency_overrides[get_optional_user]=lambda:viewer
                    assert http.get(url).status_code==403
                    grant=Entitlement(user_id=viewer.id,course_id=course.id,source=EntitlementSource.PURCHASE);db.add(grant);db.commit()
                    response=http.get(url)
                    assert response.status_code==200
                    db.delete(grant);db.commit()
                assert response.json()['content_md']==(CONTENT/'lessons'/f'{uid}.md').read_text(encoding='utf-8')

def test_refreshed_handbook_is_in_protected_course_download(refreshed_client):
    http,db,viewer,pack=refreshed_client
    course=db.query(Course).filter_by(slug='p1-inference-specialty').one()
    app.dependency_overrides[get_current_user]=lambda:viewer
    url=f'/learning/coursepack/{course.slug}/download'
    assert http.get(url).status_code==403
    db.add(Entitlement(user_id=viewer.id,course_id=course.id,source=EntitlementSource.PURCHASE));db.commit()
    response=http.get(url);assert response.status_code==200
    expected=(CONTENT/'lessons/source-p1-handbook.md').read_text(encoding='utf-8')
    with ZipFile(BytesIO(response.content)) as archive:
        assert any(archive.read(name).decode('utf-8')==expected for name in archive.namelist() if name.startswith('lessons/') and name.endswith('.md'))
        review=(CONTENT/'lessons/revised-p1-review.md').read_text(encoding='utf-8')
        assert any(archive.read(name).decode('utf-8')==review for name in archive.namelist() if name.startswith('lessons/') and name.endswith('.md'))

def test_paid_handbooks_are_not_exported_as_free_previews():
    pack=json.loads((CONTENT/'academy.json').read_text(encoding='utf-8'))
    previews=json.loads((CONTENT.parents[1]/'web/content/previews.json').read_text(encoding='utf-8'))
    index=json.loads((CONTENT/'source-index.json').read_text(encoding='utf-8'))
    assert {entry['slug'] for entry in index['courses']}=={course['slug'] for course in pack['courses']}
    for entry in index['courses']:
        assert (entry['unit'] in previews)==pack['units'][entry['unit']]['free']
    assert set(previews)=={uid for uid,meta in pack['units'].items() if meta['free']}
    assert all(uid not in previews for uid,meta in pack['units'].items() if not meta['free'])
