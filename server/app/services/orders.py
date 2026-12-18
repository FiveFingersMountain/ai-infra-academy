"""Order state machine.

pending -> paid        (payment callback)
pending -> closed      (timeout / user cancel)
paid    -> refunded    (admin refund action)
Illegal transitions raise ValueError; every payment-sourced change
funnels through apply_payment / apply_refund so entitlements stay
consistent with order status.
"""

import uuid
from datetime import datetime

from sqlalchemy.orm import Session

from app.models import Order, OrderStatus, PayChannel
from app.services import entitlements


class IllegalOrderTransition(ValueError):
    pass


def create_order(db: Session, user_id: int, course_id: int, amount_cents: int,
                 channel: PayChannel) -> Order:
    order = Order(
        order_no=_new_order_no(),
        user_id=user_id,
        course_id=course_id,
        amount_cents=amount_cents,
        channel=channel,
        status=OrderStatus.PENDING,
    )
    db.add(order)
    db.flush()
    return order


def apply_payment(db: Session, order_no: str, out_trade_no: str) -> Order:
    """Idempotent payment success handler (safe for duplicate callbacks)."""

    order = _get_by_order_no(db, order_no)
    if order.status is OrderStatus.PAID:
        return order  # duplicate callback - no-op
    if order.status is not OrderStatus.PENDING:
        raise IllegalOrderTransition(
            f"order {order_no}: cannot pay from {order.status.value}"
        )
    order.status = OrderStatus.PAID
    order.out_trade_no = out_trade_no
    order.paid_at = datetime.utcnow()
    entitlements.grant_from_paid_order(db, order)
    db.flush()
    return order


def apply_refund(db: Session, order_no: str, reference: str | None = None) -> Order:
    order = db.query(Order).filter(Order.order_no == order_no).with_for_update().one()
    if reference and order.status is OrderStatus.REFUNDED and order.refund_reference == reference:
        return order
    if order.status is not OrderStatus.PAID:
        raise IllegalOrderTransition(
            f"order {order_no}: cannot refund from {order.status.value}"
        )
    order.status = OrderStatus.REFUNDED
    order.refund_at = datetime.utcnow()
    order.refund_reference = reference
    entitlements.revoke_from_refund(db, order)
    db.flush()
    return order


def close_expired(db: Session, order: Order) -> Order:
    if order.status is not OrderStatus.PENDING:
        raise IllegalOrderTransition(
            f"order {order.order_no}: cannot close from {order.status.value}"
        )
    order.status = OrderStatus.CLOSED
    db.flush()
    return order


def _get_by_order_no(db: Session, order_no: str) -> Order:
    order = db.query(Order).filter(Order.order_no == order_no).one()
    return order


def _new_order_no() -> str:
    return f"A{datetime.utcnow().strftime('%Y%m%d%H%M%S')}{uuid.uuid4().hex[:8].upper()}"
