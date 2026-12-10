"""Select the payment gateway and apply common course pricing rules."""

from dataclasses import dataclass
from typing import Protocol

from fastapi import Request, Response
from sqlalchemy.orm import Session

from app.models import Course, Coupon, Order, PayChannel
from app.config import settings


@dataclass
class NotifyResult:
    verified: bool
    order_no: str
    out_trade_no: str
    amount_cents: int | None = None


class PaymentGateway(Protocol):
    def create_payment(self, db: Session, order: Order) -> dict: ...

    async def verify_and_parse(self, request: Request) -> NotifyResult: ...

    def ack_success(self) -> dict | Response: ...


class MockGateway:
    """Deterministic dev gateway: pay via /payments/mock/pay endpoint."""

    def create_payment(self, db: Session, order: Order) -> dict:
        return {
            "mode": "mock",
            "mock_pay_url": f"/payments/mock/pay?order_no={order.order_no}",
        }

    async def verify_and_parse(self, request: Request) -> NotifyResult:
        body = await request.json()
        return NotifyResult(
            verified=True,
            order_no=body["order_no"],
            out_trade_no=body.get("out_trade_no", "mock-trade"),
        )

    def ack_success(self) -> dict:
        return {"code": "SUCCESS"}


def get_gateway(channel: PayChannel) -> PaymentGateway:
    if settings.environment == "dev":
        return MockGateway()

    from app.services.payment_providers import AlipayGateway, WechatPayGateway

    return WechatPayGateway() if channel is PayChannel.WECHAT else AlipayGateway()


def resolve_amount(db: Session, course: Course, coupon_code: str | None) -> int:
    amount = course.price_cents
    if coupon_code:
        coupon = db.query(Coupon).filter(Coupon.code == coupon_code).one_or_none()
        if coupon is not None and _coupon_usable(coupon):
            amount = max(amount - coupon.discount_cents, 0)
    return amount


def _coupon_usable(coupon: Coupon) -> bool:
    from datetime import datetime

    if coupon.used_count >= coupon.max_uses:
        return False
    if coupon.valid_until is not None and coupon.valid_until < datetime.utcnow():
        return False
    return True
