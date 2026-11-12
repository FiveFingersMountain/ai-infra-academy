"""Learner-facing endpoints: play permission, progress reporting."""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_user
from app.models import Course, Lesson, LessonProgress, User
from app.services.entitlements import has_access

router = APIRouter(prefix="/learning", tags=["learning"])

COMPLETION_RATIO = 0.9  # >90% watched counts as complete


class ProgressReport(BaseModel):
    lesson_id: int
    position_s: int = Field(ge=0)
    duration_s: int = Field(ge=0)


@router.get("/lessons/{lesson_id}/play-url")
def get_play_url(
    lesson_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Return the VOD play URL after an entitlement check.

    The signed URL is minted by Tencent Cloud VOD (PlayerSignature) in
    prod; dev returns a placeholder so the flow is testable.
    """

    lesson = db.get(Lesson, lesson_id)
    if lesson is None:
        raise HTTPException(404, "lesson not found")
    chapter = lesson.chapter
    course = db.scalars(
        select(Course).where(Course.id == chapter.course_id)
    ).one()

    if not lesson.is_free_preview and not has_access(db, user.id, course.id):
        raise HTTPException(403, "course not purchased")

    return {
        "lesson_id": lesson.id,
        "title": lesson.title,
        "video_file_id": lesson.video_file_id,
        "play_url": f"vod://signed/{lesson.video_file_id}",  # replaced by real signature
        "resume_position_s": _last_position(db, user.id, lesson.id),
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
    progress = db.scalars(
        select(LessonProgress).where(
            LessonProgress.user_id == user.id,
            LessonProgress.lesson_id == report.lesson_id,
        )
    ).one_or_none()
    if progress is None:
        progress = LessonProgress(user_id=user.id, lesson_id=report.lesson_id)
        db.add(progress)
    progress.position_s = report.position_s
    duration = report.duration_s or lesson.duration_s
    progress.completed = progress.completed or (
        duration > 0 and report.position_s >= duration * COMPLETION_RATIO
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
