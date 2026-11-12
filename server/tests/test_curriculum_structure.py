"""Check actual curriculum contracts: coverage, boundaries and identity preservation."""
import json
from pathlib import Path
from zipfile import ZipFile
from io import BytesIO

from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from app.database import Base
from app.models import Chapter,Course,Lesson,User,LessonProgress
from import_coursepack import import_pack

ROOT=Path(__file__).resolve().parents[2]
CONTENT=ROOT/'server/content'


def test_every_refreshed_course_has_a_complete_learning_cycle_and_safe_quiz():
    pack=json.loads((CONTENT/'academy.json').read_text(encoding='utf-8'))
    baseline=json.loads((CONTENT/'course-structure-baseline.json').read_text(encoding='utf-8'))
    for course in pack['courses']:
        modules=course['modules']
        assert [m['kind'] for m in modules[:4]]==['overview','workflow','practice','review']
        assert not any(uid.startswith('source-') for m in modules[:4] for uid in m['units'])
        ids=[uid for m in modules for uid in m['units']]
        assert len(ids)==len(set(ids)),course['slug']
        assert {uid for m in baseline[course['sku']] for uid in m['units']}<=set(ids)
        assert pack['units'][modules[0]['units'][0]]['free']
        review=(CONTENT/'lessons'/f'revised-{course["sku"]}-review.md').read_text(encoding='utf-8')
        assert '<script' not in review and '<style' not in review and '<div class="quiz"' not in review
        questions=json.loads(review.split('```course-quiz\n')[1].split('\n```')[0])
        assert len(questions)==5
        for q in questions:
            assert set(q['answers'])<={o['id'] for o in q['options']}
            assert q['correct'] and q['wrong']
        if course['sku']=='b1':assert any(len(q['answers'])>1 for q in questions)


def test_reorganization_moves_existing_lesson_without_losing_progress():
    engine=create_engine('sqlite:///:memory:')
    Base.metadata.create_all(engine)
    pack=json.loads((CONTENT/'academy.json').read_text(encoding='utf-8'))
    spec=next(c for c in pack['courses'] if c['sku']=='p1')
    uid='memory-budget';title=pack['units'][uid]['title']
    with Session(engine) as db:
        user=User(phone='13900000881');course=Course(slug=spec['slug'],title='Old',price_cents=12345,published=False)
        db.add_all([user,course]);db.flush()
        chapter=Chapter(course_id=course.id,title='02 周 · 显存与调度',sort=1);db.add(chapter);db.flush()
        lesson=Lesson(chapter_id=chapter.id,title=title,video_file_id='keep-video',doc_url='keep-document')
        db.add(lesson);db.flush();old_id=lesson.id
        db.add(LessonProgress(user_id=user.id,lesson_id=old_id,position_s=42,completed=False));db.commit()
        import_pack(db,{**pack,'courses':[spec]});db.commit()
        item=db.get(Lesson,old_id)
        assert item.title==title and item.video_file_id=='keep-video' and item.doc_url=='keep-document'
        assert db.get(Chapter,item.chapter_id).title=='03 · 实验与专题'
        assert db.query(LessonProgress).filter_by(lesson_id=old_id).one().position_s==42
        assert course.price_cents==12345 and course.published is False
        count=db.query(Lesson).count();import_pack(db,{**pack,'courses':[spec]});db.commit()
        assert db.query(Lesson).count()==count
    engine.dispose()


def test_old_author_preview_urls_are_retained_without_paid_html_bodies():
    for path in (ROOT/'web/public').glob('*-5.2-full.html'):
        text=path.read_text(encoding='utf-8')
        assert 'academy-canonical-course-redirect' in text
        assert 'http-equiv="refresh"' in text and '/courses/' in text
        assert '<script' not in text and 'var QUIZ' not in text
