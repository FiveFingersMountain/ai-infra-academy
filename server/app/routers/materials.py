"""Course material downloads (code samples, zips) with entitlement checks.

Lessons reference attachments as course-relative paths, e.g.
`code/01_minimal_rag.py`. This router streams them after the same
permission gate as playback: free-preview lessons are public, paid
lessons require an entitlement.

In prod, attachments live on COS/CDN behind signed URLs — set
MATERIALS_ROOT to "" to disable this route entirely.
"""

import mimetypes
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.deps import get_optional_user
from app.models import Chapter, Course, Lesson, User
from app.services.entitlements import has_access

router = APIRouter(prefix="/learning/materials", tags=["learning"])


@router.get("/{slug}/{rel_path:path}")
def download_material(
    slug: str,
    rel_path: str,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> FileResponse:
    root = Path(settings.materials_root)
    if not root.is_dir():
        raise HTTPException(404, "materials not configured")

    course = db.scalars(select(Course).where(Course.slug == slug)).one_or_none()
    if course is None or not course.published:
        raise HTTPException(404, "course not found")

    # the requested file must be referenced by at least one lesson of this course
    referenced = any(
        rel_path in (lesson.doc_url or "", lesson.code_repo_url or "")
        for lesson in db.scalars(
            select(Lesson).join(Chapter, Lesson.chapter_id == Chapter.id).where(
                Chapter.course_id == course.id
            )
        )
    )
    if not referenced:
        raise HTTPException(404, "material not part of this course")

    # entitlement: file is free if ANY lesson referencing it is a free preview
    all_referencing = [
        lesson
        for lesson in db.scalars(
            select(Lesson).join(Chapter, Lesson.chapter_id == Chapter.id).where(
                Chapter.course_id == course.id
            )
        )
        if rel_path in (lesson.doc_url or "", lesson.code_repo_url or "")
    ]
    needs_purchase = all(not lesson.is_free_preview for lesson in all_referencing)
    if needs_purchase:
        if user is None:
            raise HTTPException(401, "login required")
        if not has_access(db, user.id, course.id):
            raise HTTPException(403, "course not purchased")

    resolved = (root / rel_path).resolve()
    if not resolved.is_file() or not resolved.is_relative_to(root.resolve()):
        raise HTTPException(404, "material not found")

    media_type = mimetypes.guess_type(resolved.name)[0] or "application/octet-stream"
    return FileResponse(resolved, media_type=media_type, filename=resolved.name)
