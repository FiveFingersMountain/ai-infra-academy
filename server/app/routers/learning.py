"""Learner-facing endpoints: my courses, play permission, progress."""

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user, get_optional_user
from app.models import Chapter, Course, Entitlement, Lesson, LessonProgress, User
from app.services.entitlements import has_access
from app.services.vod import vod_service

router = APIRouter(prefix="/learning", tags=["learning"])

COMPLETION_RATIO = 0.9  # >90% watched counts as complete


@router.get("/my")
def my_courses(
    request: Request,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> list[dict]:
    """Courses the learner can access, with completion stats."""

    from app.services.local_preview import enabled, catalog
    if enabled(request):
        return [{"id":-(i+1),"slug":c["slug"],"title":c["title"],"subtitle":c["subtitle"],"cover_url":"","total_lessons":sum(len(m["units"]) for m in c["modules"]),"completed_lessons":0} for i,c in enumerate(catalog()["courses"])]
    if user is None:
        raise HTTPException(401, "login required")
    rows = db.execute(
        select(Course, Entitlement)
        .join(Entitlement, Entitlement.course_id == Course.id)
        .where(Entitlement.user_id == user.id, Entitlement.revoked_at.is_(None))
    ).all()
    result = []
    for course, _ent in rows:
        lesson_ids = [
            lid
            for (lid,) in db.execute(
                select(Lesson.id).join(Chapter, Lesson.chapter_id == Chapter.id).where(
                    Chapter.course_id == course.id
                )
            )
        ]
        done = (
            db.query(LessonProgress)
            .filter(
                LessonProgress.user_id == user.id,
                LessonProgress.lesson_id.in_(lesson_ids),
                LessonProgress.completed.is_(True),
            )
            .count()
            if lesson_ids
            else 0
        )
        result.append(
            {
                "id": course.id,
                "slug": course.slug,
                "title": course.title,
                "subtitle": course.subtitle,
                "cover_url": course.cover_url,
                "total_lessons": len(lesson_ids),
                "completed_lessons": done,
            }
        )
    return result


class ProgressReport(BaseModel):
    lesson_id: int
    position_s: int = Field(ge=0)
    duration_s: int = Field(ge=0)


@router.get("/lessons/{lesson_id}/play-url")
def get_play_url(
    lesson_id: int,
    request: Request,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> dict:
    """Return the VOD play URL after an entitlement check.

    The signed URL is minted by Tencent Cloud VOD (PlayerSignature) in
    prod; dev returns a placeholder so the flow is testable.
    """

    from app.services.local_preview import enabled, lesson_body
    local_preview = enabled(request)
    if local_preview and lesson_id < 0:
        return lesson_body(lesson_id)
    lesson = db.get(Lesson, lesson_id)
    if lesson is None:
        raise HTTPException(404, "lesson not found")
    chapter = lesson.chapter
    course = db.scalars(
        select(Course).where(Course.id == chapter.course_id)
    ).one()

    if not course.published and not local_preview:
        raise HTTPException(404, "lesson not found")
    if not lesson.is_free_preview and not local_preview:
        if user is None:
            raise HTTPException(401, "login required")
        if not has_access(db, user.id, course.id):
            raise HTTPException(403, "course not purchased")

    service = vod_service()
    return {
        "lesson_id": lesson.id,
        "title": lesson.title,
        "video_file_id": lesson.video_file_id,
        # text lessons carry a markdown body; player renders it instead of video
        "content_md": lesson.content_md or "",
        "doc_url": lesson.doc_url,
        "code_repo_url": lesson.code_repo_url,
        "play_url": service.play_url(lesson.video_file_id),
        "resume_position_s": _last_position(db, user.id, lesson.id) if user else 0,
    }


@router.post("/progress")
def report_progress(
    report: ProgressReport,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    lesson = db.get(Lesson, report.lesson_id)
    if lesson is None:
        raise HTTPException(404, "lesson not found")
    if not lesson.chapter.course.published:
        raise HTTPException(404, "lesson not found")
    if not lesson.is_free_preview and not has_access(db, user.id, lesson.chapter.course_id):
        raise HTTPException(403, "course not purchased")
    progress = db.scalars(
        select(LessonProgress).where(
            LessonProgress.user_id == user.id,
            LessonProgress.lesson_id == report.lesson_id,
        )
    ).one_or_none()
    if progress is None:
        progress = LessonProgress(user_id=user.id, lesson_id=report.lesson_id)
        db.add(progress)
    duration = lesson.duration_s or report.duration_s
    progress.position_s = min(report.position_s, duration) if duration else report.position_s
    progress.completed = progress.completed or (
        duration > 0 and progress.position_s >= duration * COMPLETION_RATIO
    )
    db.flush()
    return {"completed": progress.completed, "position_s": progress.position_s}


def _last_position(db: Session, user_id: int, lesson_id: int) -> int:
    progress = db.scalars(
        select(LessonProgress).where(
            LessonProgress.user_id == user_id,
            LessonProgress.lesson_id == lesson_id,
        )
    ).one_or_none()
    return progress.position_s if progress else 0
