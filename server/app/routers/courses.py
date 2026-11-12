"""Public course catalog endpoints (SSR feed + learner browsing)."""

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models import Chapter, Course, Lesson

router = APIRouter(prefix="/courses", tags=["courses"])

# course-slug prefix -> product line label (matches CURRICULUM.md section 3.1).
# Own-production courses (no SKU prefix) fall into the self-paced line.
LINE_BY_PREFIX = {
    "g1-": "g", "g2-": "g",
    "u1-": "u", "u2-": "u", "u3-": "u", "u4-": "u",
    "p1-": "p", "p2-": "p", "p3-": "p", "p4-": "p",
}


def _line_of(slug: str) -> str:
    for prefix, line in LINE_BY_PREFIX.items():
        if slug.startswith(prefix):
            return line
    return "x"  # self-paced / own-production courses


@router.get("")
def list_courses(db: Session = Depends(get_db)) -> list[dict]:
    courses = db.scalars(
        select(Course).where(Course.published.is_(True)).order_by(Course.created_at.desc())
    ).all()
    return [
        {
            "id": c.id,
            "slug": c.slug,
            "title": c.title,
            "subtitle": c.subtitle,
            "cover_url": c.cover_url,
            "price_cents": c.price_cents,
            "difficulty": c.difficulty,
            "tags": [t for t in c.tags.split(",") if t],
            "line": _line_of(c.slug),
        }
        for c in courses
    ]


@router.get("/{slug}")
def get_course(slug: str, request: Request, db: Session = Depends(get_db)) -> dict:
    from app.services.local_preview import enabled, course_outline
    if enabled(request):
        outline=course_outline(slug,db)
        if outline is not None:
            return outline
    course = db.scalars(
        select(Course).options(joinedload(Course.chapters)).where(Course.slug == slug)
    ).unique().one_or_none()
    if course is None or not course.published:
        raise HTTPException(404, "course not found")
    chapters_payload = []
    for chapter in course.chapters:
        lessons = db.scalars(
            select(Lesson).where(Lesson.chapter_id == chapter.id).order_by(Lesson.sort)
        ).all()
        if not lessons:
            continue
        chapters_payload.append(
            {
                "id": chapter.id,
                "title": chapter.title,
                "sort": chapter.sort,
                "lessons": [
                    {
                        "id": l.id,
                        "title": l.title,
                        "duration_s": l.duration_s,
                        "doc_url": l.doc_url,
                        "code_repo_url": l.code_repo_url,
                        "is_free_preview": l.is_free_preview,
                        # never leak the VOD FileId in public payloads
                        "has_video": bool(l.video_file_id),
                        "has_content": bool(l.content_md),
                    }
                    for l in lessons
                ],
            }
        )
    return {
        "id": course.id,
        "slug": course.slug,
        "title": course.title,
        "subtitle": course.subtitle,
        "cover_url": course.cover_url,
        "description": course.description,
        "price_cents": course.price_cents,
        "difficulty": course.difficulty,
        "tags": [t for t in course.tags.split(",") if t],
        "chapters": chapters_payload,
    }
