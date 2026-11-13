"""运营数据分析 API（学员信息 / 学习情况 / 云环境运营）。

独立模块，不改动既有的 admin.py / workspaces.py 统计端点：
- /admin/analytics/learning   学习情况看板（按课程完课率、进度分布、活跃趋势、停滞学员）
- /admin/analytics/workspaces 云环境运营看板（按课程/厂商用量成本、状态分布、启动成功率、使用趋势）
- /admin/analytics/learners   增强学员列表（搜索/活跃筛选/分页，含学习与环境用量）
- /admin/analytics/learners/{id} 学员详情（订单 + 各课程进度 + 环境使用）

口径说明（数据模型决定）：
- lesson_progress 无学习时长字段，只有 position_s / completed / updated_at；
  因此「活跃」= updated_at 更新时间，「进度」= 完成节数/课程总节数。
- 云环境用量/成本来自 workspaces（累计）与 workspace_ledger（按日桶，GPU 计费）。
"""

from __future__ import annotations

from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import get_current_admin
from app.models import (
    Chapter,
    Course,
    Entitlement,
    Lesson,
    LessonProgress,
    Order,
    OrderStatus,
    User,
)
from app.models_workspaces import (
    VendorKind,
    Workspace,
    WorkspaceLedger,
    WsStatus,
)

router = APIRouter(prefix="/admin/analytics", tags=["admin-analytics"])

ACTIVE_DAYS = 7   # 近 7 天有学习动作 = 活跃
STALE_DAYS = 14   # 超过 14 天无学习动作 = 停滞

VENDOR_LABEL = {"cpu": "CPU", "nvidia": "NVIDIA", "ascend": "昇腾"}


# ---------------------------------------------------------------------------
# 小工具
# ---------------------------------------------------------------------------


def _date_series(days: int, now: datetime) -> list[str]:
    days = max(1, min(days, 180))
    return [(now - timedelta(days=days - 1 - i)).strftime("%Y-%m-%d") for i in range(days)]


def _lessons_per_course(db: Session) -> dict[int, int]:
    rows = db.execute(
        select(Chapter.course_id, func.count(Lesson.id))
        .join(Lesson, Lesson.chapter_id == Chapter.id)
        .group_by(Chapter.course_id)
    ).all()
    return {int(cid): int(n) for cid, n in rows}


def _course_progress_by_user(db: Session, course_id: int) -> dict[int, dict]:
    """每个学员在该课程的 touched / done / last_active。"""
    done = func.sum(case((LessonProgress.completed.is_(True), 1), else_=0))
    rows = db.execute(
        select(
            LessonProgress.user_id,
            func.count(LessonProgress.id),
            done,
            func.max(LessonProgress.updated_at),
        )
        .join(Lesson, LessonProgress.lesson_id == Lesson.id)
        .join(Chapter, Lesson.chapter_id == Chapter.id)
        .where(Chapter.course_id == course_id)
        .group_by(LessonProgress.user_id)
    ).all()
    return {
        int(uid): {
            "touched": int(touched or 0),
            "done": int(done_n or 0),
            "last": last,
        }
        for uid, touched, done_n, last in rows
    }


def _course_title_map(db: Session) -> dict[str, str]:
    return {c.slug: c.title for c in db.scalars(select(Course)).all()}


# ---------------------------------------------------------------------------
# 学习情况看板
# ---------------------------------------------------------------------------


@router.get("/learning")
def learning_analytics(
    days: int = 30,
    admin=Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> dict:
    """学习情况：按课程完课率、进度分布、每日活跃、停滞学员。"""
    now = datetime.utcnow()
    days = max(1, min(days, 180))
    since = now - timedelta(days=days)
    active_cut = now - timedelta(days=ACTIVE_DAYS)
    stale_cut = now - timedelta(days=STALE_DAYS)

    total_by_course = _lessons_per_course(db)
    owned_by_course = {
        int(cid): int(n)
        for cid, n in db.execute(
            select(Entitlement.course_id, func.count(Entitlement.id))
            .where(Entitlement.revoked_at.is_(None))
            .group_by(Entitlement.course_id)
        ).all()
    }

    buckets = {"1-24%": 0, "25-49%": 0, "50-74%": 0, "75-99%": 0, "100%": 0}
    course_rows: list[dict] = []
    started_total = 0
    completed_users_total = 0

    for course in db.scalars(select(Course).order_by(Course.id)).all():
        total = total_by_course.get(course.id, 0)
        if total <= 0:
            continue
        prog = _course_progress_by_user(db, course.id)
        started = len(prog)
        started_total += started
        completed_users = sum(1 for v in prog.values() if v["done"] >= total)
        completed_users_total += completed_users
        recent = sum(1 for v in prog.values() if v["last"] and v["last"] >= active_cut)
        avg_progress = (
            round(sum(min(1.0, v["done"] / total) for v in prog.values()) / started, 4)
            if started
            else 0.0
        )
        for v in prog.values():
            pct = min(100, round(v["done"] * 100 / total))
            if pct >= 100:
                buckets["100%"] += 1
            elif pct >= 75:
                buckets["75-99%"] += 1
            elif pct >= 50:
                buckets["50-74%"] += 1
            elif pct >= 25:
                buckets["25-49%"] += 1
            else:
                buckets["1-24%"] += 1
        course_rows.append(
            {
                "course_slug": course.slug,
                "title": course.title,
                "lessons": total,
                "owned": owned_by_course.get(course.id, 0),
                "started": started,
                "completed": completed_users,
                "completion_rate": round(completed_users / started, 4) if started else 0.0,
                "avg_progress": avg_progress,
                "recent_active": recent,
            }
        )

    # 每日活跃（去重学员数）
    active_rows = db.execute(
        select(
            func.date(LessonProgress.updated_at),
            func.count(func.distinct(LessonProgress.user_id)),
        )
        .where(LessonProgress.updated_at >= since)
        .group_by(func.date(LessonProgress.updated_at))
    ).all()
    active_map = {str(d): int(n) for d, n in active_rows}
    daily_active = [[d, active_map.get(d, 0)] for d in _date_series(days, now)]

    # 停滞学员（有学习记录但 > STALE_DAYS 未更新）
    stale_rows = db.execute(
        select(LessonProgress.user_id, func.max(LessonProgress.updated_at)).group_by(
            LessonProgress.user_id
        )
    ).all()
    stale_items: list[dict] = []
    for uid, last in stale_rows:
        if last is None or last >= stale_cut:
            continue
        u = db.get(User, int(uid))
        if u is None:
            continue
        stale_items.append(
            {
                "user_id": int(uid),
                "phone": u.phone,
                "nickname": u.nickname,
                "last_active_at": last.isoformat(),
                "days_since": (now - last).days,
            }
        )
    stale_items.sort(key=lambda x: x["days_since"], reverse=True)

    learners_owned = int(
        db.execute(
            select(func.count(func.distinct(Entitlement.user_id))).where(
                Entitlement.revoked_at.is_(None)
            )
        ).scalar()
        or 0
    )
    learners_started = int(
        db.execute(select(func.count(func.distinct(LessonProgress.user_id)))).scalar() or 0
    )
    learners_active = int(
        db.execute(
            select(func.count(func.distinct(LessonProgress.user_id))).where(
                LessonProgress.updated_at >= active_cut
            )
        ).scalar()
        or 0
    )
    lessons_completed = int(
        db.execute(
            select(func.count(LessonProgress.id)).where(LessonProgress.completed.is_(True))
        ).scalar()
        or 0
    )

    return {
        "range_days": days,
        "active_days": ACTIVE_DAYS,
        "stale_days": STALE_DAYS,
        "summary": {
            "learners_owned": learners_owned,
            "learners_started": learners_started,
            "learners_active": learners_active,
            "lessons_completed": lessons_completed,
            "courses_with_progress": len(course_rows),
            "avg_completion_rate": round(completed_users_total / started_total, 4)
            if started_total
            else 0.0,
            "stale_count": len(stale_items),
        },
        "courses": course_rows,
        "progress_buckets": [{"bucket": k, "count": v} for k, v in buckets.items()],
        "daily_active": daily_active,
        "stale_learners": stale_items[:20],
    }


# ---------------------------------------------------------------------------
# 云环境运营看板
# ---------------------------------------------------------------------------


@router.get("/workspaces")
def workspace_analytics(
    days: int = 30,
    admin=Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> dict:
    """云环境运营：按课程/厂商用量与成本、状态分布、启动成功率、每日使用趋势。"""
    now = datetime.utcnow()
    days = max(1, min(days, 180))
    since = now - timedelta(days=days)
    since_str = since.strftime("%Y-%m-%d")
    titles = _course_title_map(db)

    # 状态分布
    status_dist = [
        {"status": st.value if hasattr(st, "value") else str(st), "count": int(n)}
        for st, n in db.execute(
            select(Workspace.status, func.count(Workspace.id)).group_by(Workspace.status)
        ).all()
    ]

    # 按课程
    by_course: list[dict] = []
    for row in db.execute(
        select(
            Workspace.course_slug,
            func.count(Workspace.id),
            func.sum(case((Workspace.status == WsStatus.RUNNING, 1), else_=0)),
            func.sum(case((Workspace.status == WsStatus.QUEUED, 1), else_=0)),
            func.sum(case((Workspace.status == WsStatus.ERROR, 1), else_=0)),
            func.sum(Workspace.used_minutes),
            func.sum(Workspace.cost_cents),
            func.sum(Workspace.start_count),
            func.sum(Workspace.start_failed),
        ).group_by(Workspace.course_slug)
    ).all():
        slug, total, running, queued, error, used, cost, starts, failed = row
        starts = int(starts or 0)
        failed = int(failed or 0)
        by_course.append(
            {
                "course_slug": slug,
                "title": titles.get(slug, slug),
                "total": int(total or 0),
                "running": int(running or 0),
                "queued": int(queued or 0),
                "error": int(error or 0),
                "used_minutes": int(used or 0),
                "cost_cents": int(cost or 0),
                "start_count": starts,
                "start_failed": failed,
                "success_rate": round((starts - failed) / starts, 4) if starts else 1.0,
            }
        )
    by_course.sort(key=lambda x: x["cost_cents"], reverse=True)

    # 按厂商
    by_vendor: list[dict] = []
    for row in db.execute(
        select(
            Workspace.vendor,
            func.count(Workspace.id),
            func.sum(case((Workspace.status == WsStatus.RUNNING, 1), else_=0)),
            func.sum(case((Workspace.status == WsStatus.QUEUED, 1), else_=0)),
            func.sum(case((Workspace.status == WsStatus.ERROR, 1), else_=0)),
            func.sum(Workspace.used_minutes),
            func.sum(Workspace.cost_cents),
        ).group_by(Workspace.vendor)
    ).all():
        vendor, total, running, queued, error, used, cost = row
        key = vendor.value if isinstance(vendor, VendorKind) else str(vendor)
        by_vendor.append(
            {
                "vendor": key,
                "label": VENDOR_LABEL.get(key, key),
                "total": int(total or 0),
                "running": int(running or 0),
                "queued": int(queued or 0),
                "error": int(error or 0),
                "used_minutes": int(used or 0),
                "cost_cents": int(cost or 0),
            }
        )

    # 每日用量/成本（GPU 计费账本）
    ledger_rows = db.execute(
        select(
            WorkspaceLedger.bucket_date,
            func.sum(WorkspaceLedger.minutes),
            func.sum(WorkspaceLedger.cost_cents),
        )
        .where(WorkspaceLedger.bucket_date >= since_str)
        .group_by(WorkspaceLedger.bucket_date)
    ).all()
    usage_map = {str(d): int(m or 0) for d, m, _ in ledger_rows}
    cost_map = {str(d): int(c or 0) for d, _, c in ledger_rows}
    series_dates = _date_series(days, now)
    daily_usage = [[d, usage_map.get(d, 0)] for d in series_dates]
    daily_cost = [[d, cost_map.get(d, 0)] for d in series_dates]

    gpu_minutes = int(
        db.execute(
            select(func.coalesce(func.sum(WorkspaceLedger.minutes), 0)).where(
                WorkspaceLedger.bucket_date >= since_str
            )
        ).scalar()
        or 0
    )
    gpu_cost = int(
        db.execute(
            select(func.coalesce(func.sum(WorkspaceLedger.cost_cents), 0)).where(
                WorkspaceLedger.bucket_date >= since_str
            )
        ).scalar()
        or 0
    )

    totals = {
        "workspaces": int(
            db.execute(select(func.count(Workspace.id))).scalar() or 0
        ),
        "running": int(
            db.execute(
                select(func.count(Workspace.id)).where(
                    Workspace.status.in_([WsStatus.RUNNING, WsStatus.STARTING])
                )
            ).scalar()
            or 0
        ),
        "queued": int(
            db.execute(
                select(func.count(Workspace.id)).where(Workspace.status == WsStatus.QUEUED)
            ).scalar()
            or 0
        ),
        "error": int(
            db.execute(
                select(func.count(Workspace.id)).where(Workspace.status == WsStatus.ERROR)
            ).scalar()
            or 0
        ),
        "gpu_minutes": gpu_minutes,
        "gpu_cost_cents": gpu_cost,
    }

    return {
        "range_days": days,
        "totals": totals,
        "status_distribution": status_dist,
        "by_course": by_course,
        "by_vendor": by_vendor,
        "daily_usage_minutes": daily_usage,
        "daily_cost_cents": daily_cost,
    }


# ---------------------------------------------------------------------------
# 学员信息统计（列表 + 详情）
# ---------------------------------------------------------------------------


@router.get("/learners")
def learners_analytics(
    q: str = "",
    active: str = "all",  # all | active | stale | unstarted
    page: int = 1,
    page_size: int = 20,
    admin=Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> dict:
    """增强学员列表：每人的课程数、学习进度、最近活跃、环境用量与成本。"""
    now = datetime.utcnow()
    active_cut = now - timedelta(days=ACTIVE_DAYS)
    stale_cut = now - timedelta(days=STALE_DAYS)

    prog_rows = db.execute(
        select(
            LessonProgress.user_id,
            func.count(LessonProgress.id),
            func.sum(case((LessonProgress.completed.is_(True), 1), else_=0)),
            func.max(LessonProgress.updated_at),
        ).group_by(LessonProgress.user_id)
    ).all()
    prog_map = {
        int(uid): {
            "started": int(started or 0),
            "completed": int(completed or 0),
            "last": last,
        }
        for uid, started, completed, last in prog_rows
    }

    ent_map = {
        int(uid): int(n)
        for uid, n in db.execute(
            select(Entitlement.user_id, func.count(Entitlement.id))
            .where(Entitlement.revoked_at.is_(None))
            .group_by(Entitlement.user_id)
        ).all()
    }

    ws_map: dict[int, dict] = {}
    for uid, used, cost in db.execute(
        select(
            Workspace.user_id,
            func.sum(Workspace.used_minutes),
            func.sum(Workspace.cost_cents),
        ).group_by(Workspace.user_id)
    ).all():
        ws_map[int(uid)] = {"used_minutes": int(used or 0), "cost_cents": int(cost or 0)}

    latest_ws_status: dict[int, str] = {}
    for uid, status in db.execute(
        select(Workspace.user_id, Workspace.status).order_by(Workspace.id.desc())
    ).all():
        key = int(uid)
        if key not in latest_ws_status:
            latest_ws_status[key] = status.value if hasattr(status, "value") else str(status)

    query = db.query(User)
    if q.strip():
        like = f"%{q.strip()}%"
        query = query.filter(or_(User.phone.ilike(like), User.nickname.ilike(like)))
    users = query.order_by(User.id.desc()).all()

    records: list[dict] = []
    for u in users:
        prog = prog_map.get(u.id, {"started": 0, "completed": 0, "last": None})
        last = prog["last"]
        is_active = bool(last and last >= active_cut)
        is_stale = bool(last and last < stale_cut)
        is_unstarted = prog["started"] == 0
        if active == "active" and not is_active:
            continue
        if active == "stale" and not is_stale:
            continue
        if active == "unstarted" and not is_unstarted:
            continue
        ws = ws_map.get(u.id, {"used_minutes": 0, "cost_cents": 0})
        records.append(
            {
                "id": u.id,
                "phone": u.phone,
                "nickname": u.nickname,
                "created_at": u.created_at.isoformat(),
                "courses_owned": ent_map.get(u.id, 0),
                "lessons_started": prog["started"],
                "lessons_completed": prog["completed"],
                "last_active_at": last.isoformat() if last else None,
                "days_since_active": (now - last).days if last else None,
                "active": is_active,
                "stale": is_stale,
                "ws_used_minutes": ws["used_minutes"],
                "ws_cost_cents": ws["cost_cents"],
                "ws_status": latest_ws_status.get(u.id),
            }
        )

    total = len(records)
    page = max(1, page)
    page_size = max(1, min(page_size, 2000))
    start = (page - 1) * page_size
    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "active_days": ACTIVE_DAYS,
        "stale_days": STALE_DAYS,
        "items": records[start : start + page_size],
    }


@router.get("/learners/{user_id}")
def learner_detail(
    user_id: int,
    admin=Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> dict:
    """单个学员详情：订单 + 各课程进度 + 对应环境使用。"""
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(404, "学员不存在")

    total_by_course = _lessons_per_course(db)
    now = datetime.utcnow()

    orders = db.query(Order).filter(Order.user_id == user_id).order_by(Order.id.desc()).all()
    entitlements = (
        db.query(Entitlement)
        .filter(Entitlement.user_id == user_id, Entitlement.revoked_at.is_(None))
        .all()
    )

    course_items: list[dict] = []
    for e in entitlements:
        course = db.get(Course, e.course_id)
        if course is None:
            continue
        total = total_by_course.get(course.id, 0)
        prog = _course_progress_by_user(db, course.id).get(user_id, {"touched": 0, "done": 0, "last": None})
        workspace = (
            db.query(Workspace)
            .filter(Workspace.user_id == user_id, Workspace.course_slug == course.slug)
            .order_by(Workspace.id.desc())
            .first()
        )
        course_items.append(
            {
                "course_slug": course.slug,
                "title": course.title,
                "lessons": total,
                "lessons_completed": prog["done"],
                "lessons_started": prog["touched"],
                "progress": round(min(1.0, prog["done"] / total), 4) if total else 0.0,
                "completed": bool(total and prog["done"] >= total),
                "last_active_at": prog["last"].isoformat() if prog["last"] else None,
                "workspace": {
                    "id": workspace.id,
                    "status": workspace.status.value,
                    "used_minutes": workspace.used_minutes,
                    "cost_cents": workspace.cost_cents,
                    "remaining_minutes": None,
                }
                if workspace
                else None,
            }
        )

    return {
        "user": {
            "id": user.id,
            "phone": user.phone,
            "nickname": user.nickname,
            "created_at": user.created_at.isoformat(),
            "days_since_register": (now - user.created_at).days,
        },
        "orders": [
            {
                "order_no": o.order_no,
                "course_id": o.course_id,
                "amount_cents": o.amount_cents,
                "status": o.status.value,
                "channel": o.channel.value,
                "created_at": o.created_at.isoformat(),
                "paid_at": o.paid_at.isoformat() if o.paid_at else None,
            }
            for o in orders
        ],
        "courses": course_items,
    }
