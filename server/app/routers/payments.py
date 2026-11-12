"""Payment endpoints: create order -> pay parameter -> async callback.

Channel adapters (wechat/alipay) are isolated in services/payments.py;
this router owns order orchestration only.  Callbacks are the ONLY path
that transitions orders to paid - never trust client-side success.
"""

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database import get_db
from app.config import settings
from app.deps import get_current_user
from app.models import Course, PayChannel, User
from app.services import orders as order_service
from app.services.payments import PaymentGateway, get_gateway

router = APIRouter(prefix="/payments", tags=["payments"])


class CreateOrderRequest(BaseModel):
    course_id: int
    channel: PayChannel
    coupon_code: str | None = None


class CreateOrderResponse(BaseModel):
    order_no: str
    amount_cents: int
    # wechat: code_url for Native QR; alipay: redirect url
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

    gateway: PaymentGateway = get_gateway(req.channel)
    amount = gateway.resolve_amount(db, course, req.coupon_code)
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
    order_service.apply_payment(db, result.order_no, result.out_trade_no)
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
    from sqlalchemy import select

    return select(_order_model()).where(
        _order_model().order_no == order_no, _order_model().user_id == user_id
    )


def _order_model():
    from app.models import Order

    return Order
