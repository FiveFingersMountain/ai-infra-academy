"""Order state machine + entitlement consistency tests (money path)."""

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import Base
from app.models import Course, Entitlement, OrderStatus, PayChannel, User
from app.services import entitlements, orders
from app.services.orders import IllegalOrderTransition


@pytest.fixture
def db():
    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine)
    session = factory()
    try:
        yield session
        session.rollback()
    finally:
        session.close()


@pytest.fixture
def user(db):
    u = User(phone="13800000001")
    db.add(u)
    db.flush()
    return u


@pytest.fixture
def course(db):
    c = Course(slug="agent-rag-101", title="Agent & RAG 实战", price_cents=99000)
    db.add(c)
    db.flush()
    return c


def test_create_order_starts_pending(db, user, course):
    order = orders.create_order(db, user.id, course.id, course.price_cents, PayChannel.WECHAT)
    assert order.status is OrderStatus.PENDING
    assert order.order_no.startswith("A")
    assert not entitlements.has_access(db, user.id, course.id)


def test_payment_grants_entitlement(db, user, course):
    order = orders.create_order(db, user.id, course.id, course.price_cents, PayChannel.WECHAT)
    orders.apply_payment(db, order.order_no, "wx-trade-1")
    assert order.status is OrderStatus.PAID
    assert order.paid_at is not None
    assert entitlements.has_access(db, user.id, course.id)


def test_duplicate_payment_callback_is_idempotent(db, user, course):
    order = orders.create_order(db, user.id, course.id, course.price_cents, PayChannel.WECHAT)
    orders.apply_payment(db, order.order_no, "wx-trade-1")
    orders.apply_payment(db, order.order_no, "wx-trade-1")  # replayed callback
    grants = db.query(Entitlement).filter_by(user_id=user.id, course_id=course.id).all()
    assert len(grants) == 1


def test_refund_revokes_entitlement(db, user, course):
    order = orders.create_order(db, user.id, course.id, course.price_cents, PayChannel.WECHAT)
    orders.apply_payment(db, order.order_no, "wx-trade-1")
    orders.apply_refund(db, order.order_no)
    assert order.status is OrderStatus.REFUNDED
    assert not entitlements.has_access(db, user.id, course.id)


def test_pay_after_close_raises(db, user, course):
    order = orders.create_order(db, user.id, course.id, course.price_cents, PayChannel.WECHAT)
    orders.close_expired(db, order)
    with pytest.raises(IllegalOrderTransition):
        orders.apply_payment(db, order.order_no, "wx-trade-1")


def test_refund_unpaid_order_raises(db, user, course):
    order = orders.create_order(db, user.id, course.id, course.price_cents, PayChannel.WECHAT)
    with pytest.raises(IllegalOrderTransition):
        orders.apply_refund(db, order.order_no)


def test_grant_is_idempotent_across_sources(db, user, course):
    from app.models import EntitlementSource

    entitlements.grant(db, user.id, course.id, EntitlementSource.GIFT)
    entitlements.grant(db, user.id, course.id, EntitlementSource.PURCHASE)
    grants = db.query(Entitlement).filter_by(user_id=user.id, course_id=course.id).all()
    assert len(grants) == 1
    assert grants[0].source is EntitlementSource.GIFT  # first grant wins


def test_revoke_idempotent(db, user, course):
    from app.models import EntitlementSource

    entitlements.grant(db, user.id, course.id, EntitlementSource.PURCHASE)
    assert entitlements.revoke(db, user.id, course.id) is True
    assert entitlements.revoke(db, user.id, course.id) is False
    assert not entitlements.has_access(db, user.id, course.id)
