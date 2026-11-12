"""Admin API: auth, course CRUD, orders, learners, coupons, dashboard."""

from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_admin, require_roles
from app.models import (
    AdminRole,
    AdminUser,
    Chapter,
    Course,
    Entitlement,
    Lesson,
    LessonProgress,
    Order,
    OrderStatus,
    User,
)
from app.services.auth import create_access_token, hash_password, verify_password

router = APIRouter(prefix="/admin", tags=["admin"])


# ---------------------------------------------------------------------------
# Admin auth
# ---------------------------------------------------------------------------


class AdminLoginRequest(BaseModel):
    username: str
    password: str


@router.post("/login")
def admin_login(req: AdminLoginRequest, db: Session = Depends(get_db)) -> dict:
    admin = db.query(AdminUser).filter(AdminUser.username == req.username).one_or_none()
    if admin is None or not verify_password(req.password, admin.password_hash):
        raise HTTPException(401, "invalid credentials")
    token = create_access_token(admin.username, extra={"role": admin.role.value})
    return {"access_token": token, "role": admin.role.value}


@router.post("/bootstrap")
def bootstrap_owner(db: Session = Depends(get_db)) -> dict:
    """Create the first owner account; refuses once one exists."""

    if db.query(AdminUser).filter(AdminUser.role == AdminRole.OWNER).count() > 0:
        raise HTTPException(400, "owner already exists")
    import secrets

    password = secrets.token_urlsafe(12)
    owner = AdminUser(
        username="owner", password_hash=hash_password(password), role=AdminRole.OWNER
    )
    db.add(owner)
    db.flush()
    return {"username": "owner", "initial_password": password}


# ---------------------------------------------------------------------------
# Course CRUD (owner + ops)
# ---------------------------------------------------------------------------


class CourseUpsert(BaseModel):
    slug: str = Field(min_length=2, max_length=64, pattern=r"^[a-z0-9-]+$")
    title: str = Field(min_length=1, max_length=200)
    subtitle: str = ""
    description: str = ""
    cover_url: str = ""
    price_cents: int = Field(ge=0)
    difficulty: str = "beginner"
    tags: str = ""
    published: bool = False


@router.get("/courses")
def list_courses(
    admin: AdminUser = Depends(get_current_admin), db: Session = Depends(get_db)
) -> list[dict]:
    courses = db.scalars(select(Course).order_by(Course.id.desc())).all()
    return [_course_payload(c) for c in courses]


@router.post("/courses")
def create_course(
    body: CourseUpsert,
    admin: AdminUser = Depends(require_roles(AdminRole.OWNER, AdminRole.OPS)),
    db: Session = Depends(get_db),
) -> dict:
    if db.query(Course).filter(Course.slug == body.slug).one_or_none():
        raise HTTPException(400, "slug already exists")
    course = Course(**body.model_dump())
    db.add(course)
    db.flush()
    return _course_payload(course)


@router.patch("/courses/{course_id}")
def update_course(
    course_id: int,
    body: CourseUpsert,
    admin: AdminUser = Depends(require_roles(AdminRole.OWNER, AdminRole.OPS)),
    db: Session = Depends(get_db),
) -> dict:
    course = db.get(Course, course_id)
    if course is None:
        raise HTTPException(404, "course not found")
    for key, value in body.model_dump().items():
        setattr(course, key, value)
    db.flush()
    return _course_payload(course)


@router.get("/courses/{course_id}")
def get_course_detail(
    course_id: int, admin: AdminUser = Depends(get_current_admin), db: Session = Depends(get_db)
) -> dict:
    course = db.get(Course, course_id)
    if course is None:
        raise HTTPException(404, "course not found")
    payload = _course_payload(course)
    payload["chapters"] = [
        {
            "id": ch.id,
            "title": ch.title,
            "sort": ch.sort,
            "lessons": [
                {
                    "id": l.id,
                    "title": l.title,
                    "duration_s": l.duration_s,
                    "is_free_preview": l.is_free_preview,
                    "video_file_id": l.video_file_id,
                }
                for l in db.scalars(
                    select(Lesson).where(Lesson.chapter_id == ch.id).order_by(Lesson.sort)
                )
            ],
        }
        for ch in db.scalars(
            select(Chapter).where(Chapter.course_id == course_id).order_by(Chapter.sort)
        )
    ]
    return payload


# ---------------------------------------------------------------------------
# Orders (all admin roles)
# ---------------------------------------------------------------------------


@router.get("/orders")
def list_orders(
    status: str | None = None,
    page: int = 1,
    page_size: int = 20,
    admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> dict:
    query = db.query(Order).order_by(Order.id.desc())
    if status:
        query = query.filter(Order.status == OrderStatus(status))
    total = query.count()
    orders = query.offset((page - 1) * page_size).limit(page_size).all()
    return {
        "total": total,
        "items": [
            {
                "id": o.id,
                "order_no": o.order_no,
                "user_id": o.user_id,
                "course_id": o.course_id,
                "amount_cents": o.amount_cents,
                "status": o.status.value,
                "channel": o.channel.value,
                "created_at": o.created_at.isoformat(),
                "paid_at": o.paid_at.isoformat() if o.paid_at else None,
            }
            for o in orders
        ],
    }


@router.post("/orders/{order_no}/refund")
def refund_order(
    order_no: str,
    admin: AdminUser = Depends(require_roles(AdminRole.OWNER, AdminRole.OPS)),
    db: Session = Depends(get_db),
) -> dict:
    from app.services import orders as order_service

    order = order_service.apply_refund(db, order_no)
    return {"order_no": order.order_no, "status": order.status.value}


# ---------------------------------------------------------------------------
# Learners
# ---------------------------------------------------------------------------


@router.get("/learners")
def list_learners(
    page: int = 1,
    page_size: int = 20,
    admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> dict:
    total = db.query(User).count()
    users = (
        db.query(User)
        .order_by(User.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    items = []
    for u in users:
        bought = db.query(Entitlement).filter(
            Entitlement.user_id == u.id, Entitlement.revoked_at.is_(None)
        ).count()
        completed = db.query(LessonProgress).filter(
            LessonProgress.user_id == u.id, LessonProgress.completed.is_(True)
        ).count()
        items.append(
            {
                "id": u.id,
                "phone": u.phone,
                "nickname": u.nickname,
                "created_at": u.created_at.isoformat(),
                "courses_owned": bought,
                "lessons_completed": completed,
            }
        )
    return {"total": total, "items": items}


# ---------------------------------------------------------------------------
# Dashboard (analytics)
# ---------------------------------------------------------------------------


@router.get("/dashboard")
def dashboard(
    days: int = 30,
    admin: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> dict:
    """North-star metrics at daily granularity for the ops dashboard."""

    since = datetime.utcnow() - timedelta(days=days)
    new_users = (
        db.query(User)
        .filter(User.created_at >= since)
        .order_by(func.date(User.created_at))
        .with_entities(func.date(User.created_at), func.count())
        .group_by(func.date(User.created_at))
        .all()
    )
    paid = (
        db.query(Order)
        .filter(Order.status == OrderStatus.PAID, Order.paid_at >= since)
        .with_entities(func.date(Order.paid_at), func.count(Order.id), func.sum(Order.amount_cents))
        .group_by(func.date(Order.paid_at))
        .all()
    )
    revenue_total = db.query(func.sum(Order.amount_cents)).filter(
        Order.status == OrderStatus.PAID
    ).scalar() or 0
    paid_total = db.query(Order).filter(Order.status == OrderStatus.PAID).count()
    user_total = db.query(User).count()
    completions = db.query(LessonProgress).filter(
        LessonProgress.completed.is_(True)
    ).count()
    watched_total = db.query(LessonProgress).count()

    return {
        "totals": {
            "users": user_total,
            "paid_orders": paid_total,
            "revenue_cents": revenue_total,
            "completion_rate": round(completions / watched_total, 4) if watched_total else 0,
            "conversion_rate": round(paid_total / user_total, 4) if user_total else 0,
        },
        "series": {
            "new_users": [[str(d), c] for d, c in new_users],
            "paid_orders": [[str(d), c] for d, c, _ in paid],
            "revenue_cents": [[str(d), s] for d, _, s in paid],
        },
    }


def _course_payload(c: Course) -> dict:
    return {
        "id": c.id,
        "slug": c.slug,
        "title": c.title,
        "subtitle": c.subtitle,
        "cover_url": c.cover_url,
        "price_cents": c.price_cents,
        "difficulty": c.difficulty,
        "tags": c.tags,
        "published": c.published,
    }
