"""Local read-only review must never become a production authentication bypass."""
from io import BytesIO
from zipfile import ZipFile
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from app.config import settings
from app.database import Base,get_db
from app.main import app
from app.models import Course,Chapter,Lesson,User,Order,Entitlement,LessonProgress

@pytest.fixture
def local_review(monkeypatch):
    monkeypatch.setattr(settings,'environment','dev');monkeypatch.setattr(settings,'local_course_preview',True)
    engine=create_engine('sqlite:///:memory:',connect_args={'check_same_thread':False},poolclass=StaticPool)
    Base.metadata.create_all(engine)
    with sessionmaker(bind=engine,expire_on_commit=False)() as db:
        course=Course(slug='paid-local-check',title='Private',price_cents=9900,published=True);db.add(course);db.flush()
        chapter=Chapter(course_id=course.id,title='Chapter',sort=1);db.add(chapter);db.flush()
        lesson=Lesson(chapter_id=chapter.id,title='Paid chapter',content_md='LOCAL_REVIEW_BODY',is_free_preview=False);db.add(lesson);db.commit()
        app.dependency_overrides[get_db]=lambda:db
        try:yield db,lesson,monkeypatch
        finally:app.dependency_overrides.clear()
    engine.dispose()

def test_local_review_reads_without_creating_a_user_or_grant(local_review):
    db,lesson,_=local_review
    http=TestClient(app,client=('127.0.0.1',54000))
    assert http.get('/learning/local-preview/status').json()=={'enabled':True}
    assert http.get(f'/learning/lessons/{lesson.id}/play-url',headers={'Authorization':'Bearer stale-token'}).json()['content_md']=='LOCAL_REVIEW_BODY'
    assert len(http.get('/learning/my').json())==13
    enterprise=http.get('/courses/b1-enterprise');assert enterprise.status_code==200
    virtual=enterprise.json()['chapters'][0]['lessons'][0]['id'];assert virtual<0
    assert '使用场景与决策地图' in http.get(f'/learning/lessons/{virtual}/play-url').json()['content_md']
    archive=http.get('/learning/local-preview/p1-inference-specialty/download');assert archive.status_code==200
    with ZipFile(BytesIO(archive.content)) as zipfile:assert any('完整讲义' in zipfile.read(name).decode() for name in zipfile.namelist() if name.startswith('lessons/'))
    assert http.post('/learning/progress',json={'lesson_id':lesson.id,'position_s':1,'duration_s':1}).status_code==401
    assert all(db.query(model).count()==0 for model in [User,Order,Entitlement,LessonProgress])

def test_local_preview_course_id_can_be_used_for_sandbox_checkout(local_review):
    db, _, _ = local_review
    course = Course(slug='g1-major-map', title='Sandbox course', price_cents=9900, published=True)
    db.add(course)
    db.commit()
    http = TestClient(app, client=('127.0.0.1', 54000))

    detail = http.get('/courses/g1-major-map').json()
    assert detail['id'] == course.id
    assert detail['chapters'][0]['lessons'][0]['id'] < 0
    assert http.get('/courses/b1-enterprise').json()['id'] < 0
    phone = '13800000086'
    code = http.post('/auth/sms-code', json={'phone': phone}).json()['debug_code']
    token = http.post('/auth/login', json={'phone': phone, 'code': code}).json()['access_token']
    headers = {'Authorization': f'Bearer {token}'}
    response = http.post('/payments/orders', headers=headers,
                         json={'course_id': detail['id'], 'channel': 'wechat'})
    assert response.status_code == 200
    order = response.json()
    assert order['pay_payload']['mode'] == 'mock'
    assert http.post('/payments/mock/pay', headers=headers,
                     json={'order_no': order['order_no']}).status_code == 200
    assert db.query(Entitlement).filter_by(course_id=course.id).count() == 1


@pytest.mark.parametrize('environment,flag,host',[('prod',True,'127.0.0.1'),('staging',True,'127.0.0.1'),('dev',False,'127.0.0.1'),('dev',True,'203.0.113.10')])
def test_local_review_is_disabled_outside_explicit_local_development(local_review,environment,flag,host):
    _,lesson,monkeypatch=local_review
    monkeypatch.setattr(settings,'environment',environment);monkeypatch.setattr(settings,'local_course_preview',flag)
    http=TestClient(app,client=(host,54000))
    assert http.get('/learning/local-preview/status').json()=={'enabled':False}
    assert http.get(f'/learning/lessons/{lesson.id}/play-url').status_code==401
    assert http.get('/learning/my').status_code==401
    assert http.get('/courses/b1-enterprise').status_code==404
    assert http.get('/learning/local-preview/p1-inference-specialty/download').status_code==404
    assert http.get('/learning/local-preview/p1-inference-specialty/workbook').status_code==404
    assert http.get('/learning/local-preview/p1-inference-specialty/chapter/revised-p1-step-01').status_code==404
