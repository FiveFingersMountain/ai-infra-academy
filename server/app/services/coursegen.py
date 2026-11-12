"""Agent-driven course generation pipeline.

Flow:
  sources (web fetch / user docs) -> extraction (per-source rules)
  -> outline assembly (template) -> lesson bodies -> import into DB.

Extension points follow the Strategy pattern: a SourceAdapter yields raw
items; ExtractionRule turns items into structured points; OutlineTemplate
shapes chapters; the importer writes Course/Chapter/Lesson rows.

Future agent upgrades (LLM summarizer, scheduler) plug in as additional
strategies without touching the import contract.
"""

from dataclasses import dataclass, field
from typing import Protocol

from sqlalchemy.orm import Session

from app.models import Chapter, Course, Lesson


@dataclass
class SourceItem:
    """One raw material unit from a source."""

    title: str
    body: str
    url: str = ""
    tags: list[str] = field(default_factory=list)


@dataclass
class ContentPoint:
    """A structured teaching point extracted from raw material."""

    topic: str
    detail: str
    tags: list[str] = field(default_factory=list)


class SourceAdapter(Protocol):
    def fetch(self, spec: dict) -> list[SourceItem]: ...


class ExtractionRule(Protocol):
    def extract(self, items: list[SourceItem]) -> list[ContentPoint]: ...


class OutlineTemplate(Protocol):
    """Shapes content points into the chapter/lesson skeleton."""

    def build(self, points: list[ContentPoint], meta: dict) -> "CourseOutline": ...


@dataclass
class CourseOutline:
    title: str
    subtitle: str
    slug: str
    description: str
    price_cents: int
    difficulty: str
    tags: list[str]
    chapters: list["ChapterDraft"]


@dataclass
class ChapterDraft:
    title: str
    lessons: list["LessonDraft"]


@dataclass
class LessonDraft:
    title: str
    body: str  # lesson notes / transcript placeholder
    doc_url: str = ""
    code_repo_url: str = ""


# ---------------------------------------------------------------------------
# Built-in adapters (deterministic, no LLM required)
# ---------------------------------------------------------------------------


class WebCrawlAdapter:
    """Fetches pages over HTTP and yields one item per page.

    robots.txt and rate limiting are enforced by the crawler spec
    (allowed_domains, max_pages, delay_s); the adapter itself stays dumb.
    """

    def __init__(self, client):
        self._client = client  # httpx.AsyncClient injected by caller

    def fetch(self, spec: dict) -> list[SourceItem]:
        raise NotImplementedError("async variant used: afetch")


class KeywordExtractionRule:
    """Groups source items into teaching points by tag matching.

    Deterministic baseline; an LLM summarizer can be added later as
    another ExtractionRule implementation.
    """

    def __init__(self, topic_keywords: dict[str, list[str]]):
        self._keywords = topic_keywords  # tag -> keyword list

    def extract(self, items: list[SourceItem]) -> list[ContentPoint]:
        points: list[ContentPoint] = []
        for item in items:
            matched = []
            text = f"{item.title} {item.body}".lower()
            for tag, keywords in self._keywords.items():
                if any(k.lower() in text for k in keywords):
                    matched.append(tag)
            points.append(
                ContentPoint(
                    topic=item.title,
                    detail=item.body[:2000],
                    tags=matched or [t for t in item.tags] or ["general"],
                )
            )
        return points


class FixedTemplate:
    """Maps tags to fixed chapter headings; lessons group by tag."""

    def __init__(self, chapter_by_tag: dict[str, str], default_chapter: str):
        self._chapter_by_tag = chapter_by_tag
        self._default = default_chapter

    def build(self, points: list[ContentPoint], meta: dict) -> CourseOutline:
        buckets: dict[str, list[ContentPoint]] = {}
        for point in points:
            for tag in point.tags:
                buckets.setdefault(tag, []).append(point)

        chapters: list[ChapterDraft] = []
        for tag in self._chapter_by_tag:
            if tag in buckets:
                chapters.append(
                    ChapterDraft(
                        title=self._chapter_by_tag[tag],
                        lessons=[
                            LessonDraft(title=p.topic, body=p.detail)
                            for p in buckets[tag]
                        ],
                    )
                )
        leftover = [p for p in points if not any(t in self._chapter_by_tag for t in p.tags)]
        if leftover:
            chapters.append(
                ChapterDraft(
                    title=self._default,
                    lessons=[LessonDraft(title=p.topic, body=p.detail) for p in leftover],
                )
            )
        return CourseOutline(
            title=meta["title"],
            subtitle=meta.get("subtitle", ""),
            slug=meta["slug"],
            description=meta.get("description", ""),
            price_cents=meta.get("price_cents", 0),
            difficulty=meta.get("difficulty", "beginner"),
            tags=meta.get("tags", []),
            chapters=chapters,
        )


# ---------------------------------------------------------------------------
# Importer: the only part that touches the DB
# ---------------------------------------------------------------------------


def import_outline(db: Session, outline: CourseOutline, free_preview_first: bool = True) -> Course:
    """Persist an outline as a draft course; idempotent by slug."""

    course = db.query(Course).filter(Course.slug == outline.slug).one_or_none()
    if course is not None:
        return course
    course = Course(
        slug=outline.slug,
        title=outline.title,
        subtitle=outline.subtitle,
        description=outline.description,
        price_cents=outline.price_cents,
        difficulty=outline.difficulty,
        tags=",".join(outline.tags),
        published=False,  # drafts always land unpublished for review
    )
    db.add(course)
    db.flush()
    for ch_index, chapter_draft in enumerate(outline.chapters, start=1):
        chapter = Chapter(course_id=course.id, title=chapter_draft.title, sort=ch_index)
        db.add(chapter)
        db.flush()
        for l_index, lesson_draft in enumerate(chapter_draft.lessons, start=1):
            db.add(
                Lesson(
                    chapter_id=chapter.id,
                    title=lesson_draft.title,
                    sort=l_index,
                    doc_url=lesson_draft.doc_url,
                    code_repo_url=lesson_draft.code_repo_url,
                    is_free_preview=(free_preview_first and ch_index == 1 and l_index == 1),
                )
            )
    db.flush()
    return course
