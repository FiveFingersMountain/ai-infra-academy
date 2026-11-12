"""Entitlement service - the single source of truth for course access.

Orders, coupons, gifts and refunds all funnel through here; the play
permission check reads only this table (O(1) lookup).
"""

from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Entitlement, EntitlementSource, Order, OrderStatus


def grant(db: Session, user_id: int, course_id: int, source: EntitlementSource) -> Entitlement:
    """Grant access idempotently (unique constraint user+course)."""

    existing = db.scalar(
        select(Entitlement).where(
            Entitlement.user_id == user_id,
            Entitlement.course_id == course_id,
            Entitlement.revoked_at.is_(None),
        )
    )
    if existing:
        return existing
    entitlement = Entitlement(user_id=user_id, course_id=course_id, source=source)
    db.add(entitlement)
    db.flush()
    return entitlement


def revoke(db: Session, user_id: int, course_id: int) -> bool:
    """Revoke access (refund path). Returns True if a live grant was revoked."""

    entitlement = db.scalar(
        select(Entitlement).where(
            Entitlement.user_id == user_id,
            Entitlement.course_id == course_id,
            Entitlement.revoked_at.is_(None),
        )
    )
    if not entitlement:
        return False
    entitlement.revoked_at = datetime.utcnow()
    db.flush()
    return True


def has_access(db: Session, user_id: int, course_id: int) -> bool:
    return (
        db.scalar(
            select(Entitlement.id).where(
                Entitlement.user_id == user_id,
                Entitlement.course_id == course_id,
                Entitlement.revoked_at.is_(None),
            )
        )
        is not None
    )


def grant_from_paid_order(db: Session, order: Order) -> Entitlement:
    """Transition hook: a paid order grants purchase-sourced access."""

    if order.status is not OrderStatus.PAID:
        raise ValueError(f"order {order.order_no} is not paid (status={order.status})")
    return grant(db, order.user_id, order.course_id, EntitlementSource.PURCHASE)


def revoke_from_refund(db: Session, order: Order) -> bool:
    if order.status is not OrderStatus.REFUNDED:
        raise ValueError(f"order {order.order_no} is not refunded")
    return revoke(db, order.user_id, order.course_id)
