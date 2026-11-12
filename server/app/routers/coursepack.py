"""Authenticated download of the purchased course's text lessons and starter code."""
from io import BytesIO
import os
import hashlib
import hmac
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
def create_download_link(slug:str,user:User=Depends(get_current_user),db:Session=Depends(get_db)):
    authorized_course(db,user,slug)
    ticket=jwt.encode({"sub":str(user.id),"slug":slug,"aud":"coursepack-download",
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
    response=download_coursepack(slug,user,db)
    response.headers["Referrer-Policy"]="no-referrer"
    return response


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
        if slug=="p1-inference-specialty":directories.append(CONTENT/"materials/p1-trustworthy")
        if slug=="rag-production":directories.append(CONTENT/"materials/rag")
        for directory in directories:
            if not directory.is_dir():continue
            for path in sorted(directory.rglob("*")):
                if path.is_file() and "__pycache__" not in path.parts and path.suffix!=".pyc":
                    archive.write(path,f"{directory.name}/{path.relative_to(directory).as_posix()}")
        if slug=="p1-inference-specialty" and (PRODUCTS/"p1-trustworthy-lesson.pdf").is_file():
            archive.write(PRODUCTS/"p1-trustworthy-lesson.pdf","p1-trustworthy/可信压测实训讲义.pdf")
    buffer.seek(0)
    return StreamingResponse(iter(lambda:buffer.read(64*1024),b""),media_type="application/zip",headers={
        "Content-Disposition":f"attachment; filename*=UTF-8''{quote(slug+'-coursepack.zip')}",
        "Cache-Control":"private, no-store",
    })
