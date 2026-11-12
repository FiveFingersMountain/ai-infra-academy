"""Admin content-distribution API: material library, scheduling, publishing.

Status machine: draft -> scheduled -> published (publish returns the
external id/url; failed publish keeps status and records the error).
Publishing is idempotent — an already-published item refuses re-publish.
"""

from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_admin, require_roles
from app.models import AdminRole, AdminUser, ContentItem, ContentMetric, Course
from app.services.publisher import PLATFORMS, PublishTask, get_publisher

router = APIRouter(prefix="/admin/content", tags=["content"])


class ContentUpsert(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    platform: str = Field(pattern="^(wechat|douyin|xhs|bili)$")
    body: str = ""
    media_urls: str = ""
    course_id: int | None = None


class ScheduleRequest(BaseModel):
    scheduled_at: datetime


@router.get("/platforms")
def list_platforms(admin: AdminUser = Depends(get_current_admin)) -> list[str]:
    return list(PLATFORMS)


@router.get("/items")
def list_items(
    platform: str | None = None,
    status: str | None = None,
    admin: AdminUser = Depends(require_roles(AdminRole.OWNER, AdminRole.OPS)),
    db: Session = Depends(get_db),
) -> dict:
    query = db.query(ContentItem).order_by(ContentItem.id.desc())
    if platform:
        query = query.filter(ContentItem.platform == platform)
    if status:
        query = query.filter(ContentItem.status == status)
    items = query.limit(200).all()
    return {
        "total": len(items),
        "items": [_item_payload(i) for i in items],
    }


@router.post("/items")
def create_item(
    body: ContentUpsert,
    admin: AdminUser = Depends(require_roles(AdminRole.OWNER, AdminRole.OPS)),
    db: Session = Depends(get_db),
) -> dict:
    _ensure_course(db, body.course_id)
    item = ContentItem(**body.model_dump())
    db.add(item)
    db.flush()
    return _item_payload(item)


@router.patch("/items/{item_id}")
def update_item(
    item_id: int,
    body: ContentUpsert,
    admin: AdminUser = Depends(require_roles(AdminRole.OWNER, AdminRole.OPS)),
    db: Session = Depends(get_db),
) -> dict:
    item = db.get(ContentItem, item_id)
    if item is None:
        raise HTTPException(404, "item not found")
    if item.status == "published":
        raise HTTPException(409, "published items are immutable")
    _ensure_course(db, body.course_id)
    for key, value in body.model_dump().items():
        setattr(item, key, value)
    db.flush()
    return _item_payload(item)


@router.post("/items/{item_id}/schedule")
def schedule_item(
    item_id: int,
    body: ScheduleRequest,
    admin: AdminUser = Depends(require_roles(AdminRole.OWNER, AdminRole.OPS)),
    db: Session = Depends(get_db),
) -> dict:
    item = db.get(ContentItem, item_id)
    if item is None:
        raise HTTPException(404, "item not found")
    if item.status == "published":
        raise HTTPException(409, "already published")
    item.scheduled_at = body.scheduled_at
    item.status = "scheduled"
    db.flush()
    return _item_payload(item)


@router.post("/items/{item_id}/publish")
def publish_item(
    item_id: int,
    admin: AdminUser = Depends(require_roles(AdminRole.OWNER, AdminRole.OPS)),
    db: Session = Depends(get_db),
) -> dict:
    """Push one item to its platform now (scheduled_at ignored)."""
    item = db.get(ContentItem, item_id)
    if item is None:
        raise HTTPException(404, "item not found")
    return _publish(db, item)


@router.post("/publish-due")
def publish_due(
    confirm: bool = Query(default=False),
    admin: AdminUser = Depends(require_roles(AdminRole.OWNER, AdminRole.OPS)),
    db: Session = Depends(get_db),
) -> dict:
    """Publish every scheduled item whose time has come. Idempotent."""
    if not confirm:
        raise HTTPException(400, "pass ?confirm=true")
    now = datetime.utcnow()
    due = db.scalars(
        select(ContentItem).where(
            ContentItem.status == "scheduled",
            ContentItem.scheduled_at.is_not(None),
            ContentItem.scheduled_at <= now,
        )
    ).all()
    results = [_publish(db, item) for item in due]
    return {
        "attempted": len(results),
        "published": sum(1 for r in results if r["ok"]),
        "results": results,
    }


@router.get("/items/{item_id}/metrics")
def item_metrics(
    item_id: int,
    admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> dict:
    rows = db.scalars(
        select(ContentMetric)
        .where(ContentMetric.item_id == item_id)
        .order_by(ContentMetric.fetched_at.desc())
        .limit(50)
    ).all()
    return {
        "item_id": item_id,
        "snapshots": [
            {
                "impressions": m.impressions,
                "likes": m.likes,
                "comments": m.comments,
                "conversions": m.conversions,
                "fetched_at": m.fetched_at.isoformat(),
            }
            for m in rows
        ],
    }


# ---------------------------------------------------------------------------
# internals
# ---------------------------------------------------------------------------


def _publish(db: Session, item: ContentItem) -> dict:
    if item.status == "published":
        raise HTTPException(409, f"item {item.id} already published")
    result = get_publisher(item.platform).publish(
        PublishTask(
            platform=item.platform,
            title=item.title,
            body=item.body,
            media_urls=item.media_urls,
            course_id=item.course_id,
        )
    )
    if not result.ok:
        # keep status; the ops UI shows the error and can retry
        return {"item_id": item.id, "ok": False, "error": result.error}
    item.status = "published"
    item.published_url = result.published_url
    db.flush()
    return {
        "item_id": item.id,
        "ok": True,
        "external_id": result.external_id,
        "published_url": result.published_url,
    }


def _ensure_course(db: Session, course_id: int | None) -> None:
    if course_id is not None and db.get(Course, course_id) is None:
        raise HTTPException(400, "course_id does not exist")


def _item_payload(i: ContentItem) -> dict:
    return {
        "id": i.id,
        "title": i.title,
        "platform": i.platform,
        "status": i.status,
        "body": i.body[:400],
        "media_urls": i.media_urls,
        "scheduled_at": i.scheduled_at.isoformat() if i.scheduled_at else None,
        "published_url": i.published_url,
        "course_id": i.course_id,
        "created_at": i.created_at.isoformat(),
    }
