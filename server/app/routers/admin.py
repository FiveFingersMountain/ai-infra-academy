"""Admin API: auth, course CRUD, orders, learners, coupons, dashboard."""

from datetime import datetime, timedelta
from secrets import compare_digest, token_urlsafe
from typing import Literal

from fastapi import APIRouter, Depends, Header, HTTPException, Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError, NoResultFound
from sqlalchemy.orm import Session

from app.config import settings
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
    SupportNotification,
    SupportRequest,
    User,
)
from app.models_workspaces import AdminOpLog
from app.routers.support import ENTERPRISE
from app.services.admin_ops import audit_entry, record_operation
from app.services.auth import create_access_token, hash_password, verify_password
from app.services.support_notifications import MAX_ATTEMPTS, configured

router = APIRouter(prefix="/admin", tags=["admin"])


# ---------------------------------------------------------------------------
# Admin auth
# ---------------------------------------------------------------------------


class AdminLoginRequest(BaseModel):
    username: str
    password: str


class AdminPasswordChange(BaseModel):
    current_password: str
    new_password: str = Field(min_length=12, max_length=128)


@router.post("/login")
def admin_login(req: AdminLoginRequest, db: Session = Depends(get_db)) -> dict:
    admin = db.query(AdminUser).filter(AdminUser.username == req.username).one_or_none()
    if admin is None or not verify_password(req.password, admin.password_hash):
        raise HTTPException(401, "invalid credentials")
    token = create_access_token(admin.username, extra={"role": admin.role.value, "token_version": admin.token_version})
    return {"access_token": token, "role": admin.role.value}


@router.post("/password")
def change_admin_password(
    body: AdminPasswordChange, admin: AdminUser = Depends(get_current_admin), db: Session = Depends(get_db),
) -> dict:
    if not verify_password(body.current_password, admin.password_hash):
        raise HTTPException(400, "当前密码不正确")
    if body.current_password == body.new_password:
        raise HTTPException(400, "新密码不能与当前密码相同")
    admin.password_hash = hash_password(body.new_password)
    admin.token_version += 1
    record_operation(db, admin, "admin.password.change", "admin", admin.id)
    return {"ok": True}


@router.get("/me")
def admin_profile(response: Response, admin: AdminUser = Depends(get_current_admin)) -> dict:
    response.headers["Cache-Control"] = "no-store"
    return {"username": admin.username, "role": admin.role.value}


@router.post("/bootstrap")
def bootstrap_owner(
    db: Session = Depends(get_db), x_admin_bootstrap_token: str | None = Header(default=None),
) -> dict:
    """Create the first owner account; refuses once one exists."""

    if settings.environment != "dev" and (
        not settings.admin_bootstrap_token or not x_admin_bootstrap_token
        or not compare_digest(settings.admin_bootstrap_token.encode(), x_admin_bootstrap_token.encode())
    ):
        raise HTTPException(403, "管理员初始化凭据无效")
    if db.query(AdminUser).filter(AdminUser.role == AdminRole.OWNER).count() > 0:
        raise HTTPException(400, "owner already exists")

    password = token_urlsafe(18)
    owner = AdminUser(
        username="owner", password_hash=hash_password(password), role=AdminRole.OWNER
    )
    db.add(owner)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "管理员已初始化")
    return {"username": "owner", "initial_password": password}


@router.get("/operations")
def operations(
    response: Response, admin: AdminUser = Depends(require_roles(AdminRole.OWNER, AdminRole.OPS)),
    db: Session = Depends(get_db),
) -> dict:
    response.headers["Cache-Control"] = "no-store"
    open_ticket = SupportRequest.status != "handled"
    recent = db.scalars(select(SupportRequest).where(open_ticket)
        .order_by(SupportRequest.created_at.desc()).limit(6))
    audits = db.scalars(select(AdminOpLog).order_by(AdminOpLog.id.desc()).limit(20))
    return {
        "tickets": db.scalar(select(func.count()).select_from(SupportRequest).where(open_ticket)),
        "enterprise": db.scalar(select(func.count()).select_from(SupportRequest).where(open_ticket, ENTERPRISE)),
        "reviews": db.scalar(select(func.count()).select_from(Course).where(Course.status == "review_pending")),
        "notification_enabled": configured(),
        "notification_failures": db.scalar(select(func.count()).select_from(SupportNotification).where(
            SupportNotification.sent_at.is_(None), SupportNotification.attempts >= MAX_ATTEMPTS,
        )),
        "recent": [
            {"id": row.id, "topic": row.topic, "course": row.course, "status": row.status,
             "created_at": f"{row.created_at.isoformat()}Z"}
            for row in recent
        ],
        "audit": [audit_entry(row) for row in audits],
    }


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
    if body.published:
        raise HTTPException(409, "请创建草稿并提交上架审核，再由负责人批准上架")
    course = Course(**body.model_dump(), status="draft")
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
    course = _lock_course(db, course_id)
    if course.status == "review_pending":
        raise HTTPException(409, "课程正在审核，请先完成审核")
    if body.published and not course.published:
        raise HTTPException(409, "请先提交上架审核，再由负责人批准上架")
    changed_visibility = course.published != body.published
    for key, value in body.model_dump().items():
        setattr(course, key, value)
    if changed_visibility:
        course.status = "published" if body.published else "draft"
        record_operation(db, admin, "course.publish" if body.published else "course.unpublish", "course", course.id)
    db.flush()
    return _course_payload(course)


def _lock_course(db: Session, course_id: int) -> Course:
    course = db.scalar(select(Course).where(Course.id == course_id).with_for_update())
    if course is None:
        raise HTTPException(404, "课程不存在")
    return course


class CourseReviewNote(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    note: str = Field(min_length=1, max_length=300, pattern=r"^[^\x00-\x08\x0b\x0c\x0e-\x1f]+$")


class CourseDecision(CourseReviewNote):
    decision: Literal["approve", "reject"]


@router.post("/courses/{course_id}/submit-review")
def submit_course_review(
    course_id: int, payload: CourseReviewNote,
    admin: AdminUser = Depends(require_roles(AdminRole.OWNER, AdminRole.OPS)), db: Session = Depends(get_db),
) -> dict:
    course = _lock_course(db, course_id)
    if course.published or course.status == "review_pending":
        raise HTTPException(409, "当前课程已上架或已提交审核")
    course.status = "review_pending"
    record_operation(db, admin, "course.submit", "course", course.id, {"note": payload.note})
    return _course_payload(course)


@router.get("/courses/{course_id}/review")
def course_review_context(
    course_id: int, response: Response, admin: AdminUser = Depends(get_current_admin), db: Session = Depends(get_db),
) -> dict:
    response.headers["Cache-Control"] = "no-store"
    course = db.get(Course, course_id)
    if course is None:
        raise HTTPException(404, "课程不存在")
    history = db.scalars(select(AdminOpLog).where(
        AdminOpLog.target_type == "course", AdminOpLog.target_id == str(course.id),
    ).order_by(AdminOpLog.id.desc()).limit(20))
    lesson_count = db.scalar(select(func.count()).select_from(Lesson).join(Chapter).where(Chapter.course_id == course.id))
    return {**_course_payload(course), "description": course.description, "lesson_count": lesson_count,
            "history": [audit_entry(row, with_note=True) for row in history]}


@router.post("/courses/{course_id}/review")
def decide_course_review(
    course_id: int, payload: CourseDecision,
    admin: AdminUser = Depends(require_roles(AdminRole.OWNER)), db: Session = Depends(get_db),
) -> dict:
    course = _lock_course(db, course_id)
    if course.status != "review_pending" or course.published:
        raise HTTPException(409, "课程已发生变更，请刷新审核队列")
    course.published = payload.decision == "approve"
    course.status = "published" if course.published else "review_rejected"
    record_operation(db, admin, f"course.{payload.decision}", "course", course.id, {"note": payload.note})
    return _course_payload(course)


@router.post("/courses/{course_id}/unpublish")
def unpublish_course(
    course_id: int, payload: CourseReviewNote,
    admin: AdminUser = Depends(require_roles(AdminRole.OWNER, AdminRole.OPS)), db: Session = Depends(get_db),
) -> dict:
    course = _lock_course(db, course_id)
    if not course.published:
        raise HTTPException(409, "课程已下架")
    course.published = False
    course.status = "draft"
    record_operation(db, admin, "course.unpublish", "course", course.id, {"note": payload.note})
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
                "refund_reference": o.refund_reference,
                "paid_at": o.paid_at.isoformat() if o.paid_at else None,
            }
            for o in orders
        ],
    }


class RefundRecord(BaseModel):
    reference: str = Field(min_length=4, max_length=96, pattern=r"^[A-Za-z0-9_-]+$")
    confirmed: bool = False


@router.post("/orders/{order_no}/refund")
def refund_order(
    order_no: str,
    record: RefundRecord | None = None,
    admin: AdminUser = Depends(require_roles(AdminRole.OWNER, AdminRole.OPS)),
    db: Session = Depends(get_db),
) -> dict:
    from app.services import orders as order_service

    if settings.environment != "dev" and (record is None or not record.confirmed):
        raise HTTPException(422, "请确认原支付渠道已退款，并填写成功退款的凭证号")
    try:
        order = order_service.apply_refund(db, order_no, record.reference if record else None)
    except NoResultFound:
        raise HTTPException(404, "订单不存在")
    except order_service.IllegalOrderTransition:
        raise HTTPException(409, "当前订单状态无法登记退款")
    if db.scalar(select(AdminOpLog.id).where(
        AdminOpLog.action == "order.refund", AdminOpLog.target_type == "order", AdminOpLog.target_id == order.order_no,
    ).limit(1)) is None:
        record_operation(db, admin, "order.refund", "order", order.order_no, {"reference": order.refund_reference})
    return {"order_no": order.order_no, "status": order.status.value, "refund_reference": order.refund_reference}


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
        "status": "published" if c.published else c.status,
    }
