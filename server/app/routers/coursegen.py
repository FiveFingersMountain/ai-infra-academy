"""Admin endpoint: generate a draft course from web sources.

POST /admin/coursegen/run
  spec: crawl sources + extraction rule + template + course meta
Runs the deterministic pipeline (crawl -> extract -> outline -> import);
future LLM/agent strategies register as additional rule implementations.
"""

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import require_roles
from app.models import AdminRole, AdminUser, Course
from app.services.coursegen import (
    FixedTemplate,
    KeywordExtractionRule,
    import_outline,
)
from app.services.crawler import PoliteWebAdapter

router = APIRouter(prefix="/admin/coursegen", tags=["coursegen"])


class CrawlSpecRequest(BaseModel):
    urls: list[str] = Field(default_factory=list)
    allowed_domains: list[str] = Field(default_factory=list)
    max_pages: int = Field(default=10, ge=1, le=50)
    delay_s: float = Field(default=1.0, ge=0.2, le=10.0)


class GenerateRequest(BaseModel):
    crawl: CrawlSpecRequest
    # tag -> keywords for grouping teaching points
    topic_keywords: dict[str, list[str]]
    # tag -> chapter title mapping
    chapter_by_tag: dict[str, str]
    default_chapter: str = "补充内容"
    meta: dict  # title/slug/subtitle/description/price_cents/difficulty/tags


@router.post("/run")
async def generate_course(
    req: GenerateRequest,
    admin: AdminUser = Depends(require_roles(AdminRole.OWNER, AdminRole.OPS)),
    db: Session = Depends(get_db),
) -> dict:
    # 1. crawl
    adapter = PoliteWebAdapter()
    items = await adapter.afetch(req.crawl.model_dump())

    # 2. extract -> 3. outline
    rule = KeywordExtractionRule(req.topic_keywords)
    points = rule.extract(items)
    template = FixedTemplate(req.chapter_by_tag, req.default_chapter)
    outline = template.build(points, req.meta)

    # 4. import (draft, unpublished, idempotent by slug)
    course = import_outline(db, outline)
    lesson_count = sum(len(ch.lessons) for ch in outline.chapters)
    return {
        "course_id": course.id,
        "slug": course.slug,
        "published": course.published,
        "chapters": len(outline.chapters),
        "lessons": lesson_count,
        "sources_used": len(items),
    }


@router.get("/courses/{slug}/preview-outline")
def preview_outline(
    slug: str,
    admin: AdminUser = Depends(require_roles(AdminRole.OWNER, AdminRole.OPS)),
    db: Session = Depends(get_db),
) -> dict:
    from fastapi import HTTPException

    from app.models import Chapter, Lesson

    course = db.query(Course).filter(Course.slug == slug).one_or_none()
    if course is None:
        raise HTTPException(404, "course not found")
    chapters = (
        db.query(Chapter)
        .filter(Chapter.course_id == course.id)
        .order_by(Chapter.sort)
        .all()
    )
    return {
        "title": course.title,
        "slug": course.slug,
        "published": course.published,
        "chapters": [
            {
                "title": ch.title,
                "lessons": [
                    lesson.title
                    for lesson in db.query(Lesson)
                    .filter(Lesson.chapter_id == ch.id)
                    .order_by(Lesson.sort)
                    .all()
                ],
            }
            for ch in chapters
        ],
    }
