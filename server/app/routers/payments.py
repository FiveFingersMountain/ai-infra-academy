"""Payment endpoints: create order -> pay parameter -> async callback.

Channel adapters (wechat/alipay) are isolated in services/payments.py;
this router owns order orchestration only.  Callbacks are the ONLY path
that transitions orders to paid - never trust client-side success.
"""

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.config import settings
from app.deps import get_current_user
from app.models import Course, Order, OrderStatus, PayChannel, User
from app.services import orders as order_service
from app.services.payments import get_gateway, resolve_amount

router = APIRouter(prefix="/payments", tags=["payments"])


class CreateOrderRequest(BaseModel):
    course_id: int
    channel: PayChannel
    coupon_code: str | None = None


class CreateOrderResponse(BaseModel):
    order_no: str
    amount_cents: int
    # Merchant checkout returns a QR code URL.
    pay_payload: dict


class MockPayRequest(BaseModel):
    order_no: str


@router.post("/mock/pay")
def mock_pay(
    req: MockPayRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Complete an owned sandbox order; unavailable outside development."""
    if settings.environment != "dev":
        raise HTTPException(404, "not found")
    order = db.scalars(_select_order(req.order_no, user.id)).one_or_none()
    if order is None:
        raise HTTPException(404, "order not found")
    if order.status.value not in ("pending", "paid"):
        raise HTTPException(409, "order cannot be paid")
    order_service.apply_payment(db, order.order_no, f"mock-{order.order_no}")
    return {"status": "paid", "order_no": order.order_no}


@router.post("/orders", response_model=CreateOrderResponse)
def create_order(
    req: CreateOrderRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CreateOrderResponse:
    course = db.get(Course, req.course_id)
    if course is None or not course.published:
        raise HTTPException(404, "course not found")

    gateway = get_gateway(req.channel)
    amount = resolve_amount(db, course, req.coupon_code)
    if settings.environment != "dev" and amount <= 0:
        raise HTTPException(400, "zero-amount orders do not use merchant checkout")
    order = order_service.create_order(db, user.id, course.id, amount, req.channel)
    payload = gateway.create_payment(db, order)
    return CreateOrderResponse(
        order_no=order.order_no, amount_cents=order.amount_cents, pay_payload=payload
    )


@router.post("/notify/{channel}")
async def payment_notify(channel: PayChannel, request: Request, db: Session = Depends(get_db)):
    """Gateway async callback. Signature verified inside the adapter."""

    gateway = get_gateway(channel)
    result = await gateway.verify_and_parse(request)
    if not result.verified:
        raise HTTPException(400, "invalid signature")
    order = db.scalar(select(Order).where(Order.order_no == result.order_no).with_for_update())
    if order is None or order.channel is not channel:
        raise HTTPException(400, "notification does not match an order")
    if settings.environment != "dev" and result.amount_cents != order.amount_cents:
        raise HTTPException(400, "notification amount does not match the order")
    if order.status in (OrderStatus.PAID, OrderStatus.REFUNDED):
        if order.out_trade_no != result.out_trade_no:
            raise HTTPException(409, "order already recorded a different payment")
    else:
        try:
            order_service.apply_payment(db, result.order_no, result.out_trade_no)
        except order_service.IllegalOrderTransition as exc:
            raise HTTPException(409, "order cannot be paid") from exc
    db.commit()
    return gateway.ack_success()


@router.get("/orders/{order_no}")
def query_order(
    order_no: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    order = db.scalars(
        _select_order(order_no, user.id)
    ).one_or_none()
    if order is None:
        raise HTTPException(404, "order not found")
    return {
        "order_no": order.order_no,
        "status": order.status.value,
        "amount_cents": order.amount_cents,
        "paid_at": order.paid_at.isoformat() if order.paid_at else None,
    }


def _select_order(order_no: str, user_id: int):
    return select(Order).where(Order.order_no == order_no, Order.user_id == user_id)
