"""Authenticated download of the purchased course's text lessons and starter code."""
from io import BytesIO
import os
import hashlib
import hmac
import json
import re
from typing import Literal
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import quote
from zipfile import ZipFile, ZIP_DEFLATED

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse, FileResponse
from sqlalchemy.orm import Session
from jose import JWTError, jwt

from app.database import get_db
from app.config import settings
from app.deps import get_current_user
from app.models import Chapter, Course, Lesson, User
from app.services.entitlements import has_access

router=APIRouter(prefix="/learning/coursepack",tags=["learning"])
CONTENT=Path(__file__).resolve().parents[2]/"content"
PRODUCTS=Path(os.environ.get("ACADEMY_PRODUCTS_ROOT", str(CONTENT.parent/"storage/products")))
DOWNLOAD_KEY=hmac.new(settings.jwt_secret.encode(),b"academy-coursepack-download-v1",hashlib.sha256).hexdigest()


def authorized_course(db,user,slug):
    course=db.query(Course).filter_by(slug=slug,published=True).one_or_none()
    if course is None:raise HTTPException(404,"course not found")
    if course.price_cents>0 and not has_access(db,user.id,course.id):
        raise HTTPException(403,"course not purchased")
    return course


@router.post("/{slug}/download-link")
def create_download_link(slug:str,user:User=Depends(get_current_user),db:Session=Depends(get_db),edition:Literal['coursepack','standard','chapter']=Query('coursepack'),unit:str|None=Query(None,max_length=160)):
    authorized_course(db,user,slug)
    if edition=='chapter':
        chapter_path(slug,unit)
    ticket=jwt.encode({"sub":str(user.id),"slug":slug,"edition":edition,"aud":"coursepack-download",
                       "unit":unit if edition=='chapter' else None,
                       "exp":datetime.now(timezone.utc)+timedelta(seconds=60)},DOWNLOAD_KEY,algorithm="HS256")
    from fastapi.responses import JSONResponse
    return JSONResponse({"url":f"/learning/coursepack/{quote(slug,safe='')}/file?ticket={ticket}","expires_in":60},
                        headers={"Cache-Control":"private, no-store"})


@router.get("/{slug}/file")
def download_with_ticket(slug:str,ticket:str=Query(min_length=1,max_length=2048),db:Session=Depends(get_db)):
    try:
        claims=jwt.decode(ticket,DOWNLOAD_KEY,algorithms=["HS256"],audience="coursepack-download",options={"require_exp":True})
        if claims.get("slug")!=slug:raise ValueError("wrong course")
        user=db.get(User,int(claims["sub"]))
        if user is None:raise ValueError("unknown user")
    except (JWTError,ValueError,KeyError,TypeError):
        raise HTTPException(401,"下载链接已失效，请在学习页重新点击下载。") from None
    # Every request rechecks current entitlements, including revoked access.
    if claims.get('edition','coursepack') not in {'coursepack','standard','chapter'}:raise HTTPException(401,'invalid download edition')
    if claims.get('edition')=='standard':
        authorized_course(db,user,slug)
        response=standard_workbook(slug)
    elif claims.get('edition')=='chapter':
        authorized_course(db,user,slug)
        response=chapter_download(slug,claims.get('unit'))
    else:response=download_coursepack(slug,user,db)
    response.headers["Referrer-Policy"]="no-referrer"
    return response


def standard_directory(slug):
    if not re.fullmatch(r'[a-z0-9-]+',slug):return None
    pack=json.loads((CONTENT/'academy.json').read_text(encoding='utf-8'))
    if not any(c['slug']==slug for c in pack['courses']):return None
    return CONTENT/'materials/standard-courses'/slug


def chapter_path(slug,unit):
    if not isinstance(unit,str) or not re.fullmatch(r'[a-z0-9-]+',unit):raise HTTPException(404,'chapter not found')
    pack=json.loads((CONTENT/'academy.json').read_text(encoding='utf-8'))
    course=next((c for c in pack['courses'] if c['slug']==slug),None)
    if course is None or not any(unit in m['units'] for m in course['modules']):raise HTTPException(404,'chapter not in this course')
    path=PRODUCTS/'chapters'/(unit+'-full.zip')
    if not path.is_file():raise HTTPException(503,'本章完整交付包暂不可用，请联系课程管理员。')
    return path


def chapter_download(slug,unit):
    return FileResponse(chapter_path(slug,unit),media_type='application/zip',filename=unit+'-full.zip',headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'})


def standard_workbook(slug):
    if standard_directory(slug) is None:raise HTTPException(404,'course workbook not found')
    path=PRODUCTS/(slug+'-standard.pdf')
    if not path.is_file():raise HTTPException(503,'主线讲义暂不可用，请联系课程管理员。')
    return FileResponse(path,media_type='application/pdf',filename=slug+'-workbook.pdf',headers={'Cache-Control':'private, no-store'})


@router.get("/{slug}/download")
def download_coursepack(slug:str,user:User=Depends(get_current_user),db:Session=Depends(get_db)):
    course=authorized_course(db,user,slug)
    if slug=="ai-infra-fieldguide":
        artifact=PRODUCTS/"ai-infra-fieldguide.zip"
        if not artifact.is_file():raise HTTPException(503,"资料文件暂不可用，请联系服务方。")
        # Stream from a fixed private file, rather than loading 426 MiB into RAM.
        return FileResponse(artifact,media_type="application/zip",filename="ai-infra-fieldguide.zip",
                            headers={"Cache-Control":"private, no-store"})
    lessons=(db.query(Lesson).join(Chapter,Lesson.chapter_id==Chapter.id)
             .filter(Chapter.course_id==course.id).order_by(Chapter.sort,Lesson.sort).all())
    buffer=BytesIO()
    with ZipFile(buffer,"w",ZIP_DEFLATED) as archive:
        archive.writestr("README.md",f"# {course.title}\n\n个人学习资料。保留版本、原始数据与失败记录。实验示例不构成性能保证。\n")
        for i,lesson in enumerate(lessons,1):
            if lesson.content_md:
                # No authored title or URL is used as a filesystem path.
                archive.writestr(f"lessons/{i:03}.md",lesson.content_md)
        directories=[CONTENT/"materials/common"]
        standard=standard_directory(slug)
        if standard is not None:directories.append(standard)
        if slug=="p1-inference-specialty":directories.append(CONTENT/"materials/p1-trustworthy")
        if slug=="rag-production":directories.append(CONTENT/"materials/rag")
        for directory in directories:
            if not directory.is_dir():continue
            for path in sorted(directory.rglob("*")):
                if path.is_file() and "__pycache__" not in path.parts and path.suffix!=".pyc":
                    archive.write(path,f"{directory.name}/{path.relative_to(directory).as_posix()}")
        if slug=="p1-inference-specialty" and (PRODUCTS/"p1-trustworthy-lesson.pdf").is_file():
            archive.write(PRODUCTS/"p1-trustworthy-lesson.pdf","p1-trustworthy/可信压测实训讲义.pdf")
        if standard is not None and (PRODUCTS/(slug+'-standard.pdf')).is_file():
            archive.write(PRODUCTS/(slug+'-standard.pdf'),"practice/主线讲义.pdf")
    buffer.seek(0)
    return StreamingResponse(iter(lambda:buffer.read(64*1024),b""),media_type="application/zip",headers={
        "Content-Disposition":f"attachment; filename*=UTF-8''{quote(slug+'-coursepack.zip')}",
        "Cache-Control":"private, no-store",
    })
