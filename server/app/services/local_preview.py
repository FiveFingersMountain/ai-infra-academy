"""Explicit loopback-only, development-only read access for the site owner."""
import json
from pathlib import Path
from fastapi import Request,HTTPException
from app.config import settings

CONTENT=Path(__file__).resolve().parents[2]/'content'

def enabled(request:Request|None)->bool:
    return bool(settings.local_course_preview and settings.environment=='dev' and request is not None and request.client and request.client.host in {'127.0.0.1','::1'})

def require_local_preview(request:Request):
    if not enabled(request):raise HTTPException(404,'local course preview is disabled')

def catalog():
    return json.loads((CONTENT/'academy.json').read_text(encoding='utf-8'))

def course_outline(slug,db=None):
    pack=catalog()
    for ci,course in enumerate(pack['courses']):
        if course['slug']!=slug:continue
        ids={uid:-(i+1) for i,uid in enumerate(pack['units'])}
        aliases={}
        course_id=-(ci+1)
        if db is not None:
            from app.models import Course,Chapter,Lesson
            course_row=db.query(Course).filter_by(slug=slug).one_or_none()
            if course_row is not None:
                if course_row.published:
                    course_id=course_row.id
                for lesson,chapter_title in db.query(Lesson,Chapter.title).join(Chapter,Lesson.chapter_id==Chapter.id).filter(Chapter.course_id==course_row.id):
                    aliases[(chapter_title,lesson.title)]=lesson.id
        return {'id':course_id,'slug':slug,'title':course['title'],'subtitle':course['subtitle'],'description':course['project'],'cover_url':'','price_cents':course['priceCents'],'difficulty':course['level'],'tags':[course['level']],'chapters':[
            {'id':-(mi+1),'title':mod['title'],'sort':mi+1,'lessons':[
                {'id':ids[uid],'db_lesson_id':aliases.get((mod['title'],pack['units'][uid]['title'])),'title':pack['units'][uid]['title'],'duration_s':0,'doc_url':'','code_repo_url':'','is_free_preview':pack['units'][uid]['free'],'has_content':True,'has_video':False} for uid in mod['units']
            ]} for mi,mod in enumerate(course['modules'])]}
    return None

def lesson_body(lesson_id):
    pack=catalog();index=-lesson_id-1
    if index<0 or index>=len(pack['units']):raise HTTPException(404,'lesson not found')
    uid=list(pack['units'])[index];meta=pack['units'][uid]
    return {'lesson_id':lesson_id,'title':meta['title'],'video_file_id':'','content_md':(CONTENT/'lessons'/f'{uid}.md').read_text(encoding='utf-8'),'doc_url':'','code_repo_url':'','play_url':'','resume_position_s':0}
