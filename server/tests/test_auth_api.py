"""API-level tests: auth flow, course catalog, play permission gate."""

from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.models import Chapter, Course, Lesson, User


@pytest.fixture
def client():
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,  # share one in-memory DB across sessions/threads
    )
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    session = factory()

    def override_get_db():
        try:
            yield session
            session.commit()
        except Exception:
            session.rollback()
            raise
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db
    try:
        yield TestClient(app), session
    finally:
        app.dependency_overrides.clear()
        session.close()


def _seed_published_course(session) -> Course:
    course = Course(
        slug="sample-course",
        title="Agent & RAG 实战",
        price_cents=99000,
        published=True,
    )
    session.add(course)
    session.flush()
    chapter = Chapter(course_id=course.id, title="第一章", sort=0)
    session.add(chapter)
    session.flush()
    preview = Lesson(
        chapter_id=chapter.id, title="试听：课程导览", is_free_preview=True, duration_s=300
    )
    paid = Lesson(
        chapter_id=chapter.id, title="1.1 Agent 原理", video_file_id="vod-file-1", duration_s=1200
    )
    session.add_all([preview, paid])
    session.commit()
    return course


def test_healthz(client):
    http, _ = client
    assert http.get("/healthz").status_code == 200


def test_sms_login_flow(client):
    http, session = client
    resp = http.post("/auth/sms-code", json={"phone": "13800000002"})
    assert resp.status_code == 200
    code = resp.json()["debug_code"]

    resp = http.post("/auth/login", json={"phone": "13800000002", "code": code})
    assert resp.status_code == 200
    body = resp.json()
    assert body["is_new_user"] is True
    assert body["access_token"]

    # wrong code rejected
    resp = http.post("/auth/login", json={"phone": "13800000002", "code": "000000"})
    assert resp.status_code == 400


def test_course_catalog_shows_free_preview_but_hides_fileid(client):
    http, session = client
    _seed_published_course(session)
    resp = http.get("/courses/sample-course")
    assert resp.status_code == 200
    payload = resp.json()
    lessons = payload["chapters"][0]["lessons"]
    assert lessons[0]["is_free_preview"] is True
    assert all("video_file_id" not in lesson for lesson in lessons)
    assert lessons[1]["has_video"] is True

    # unpublished course is invisible
    draft = Course(slug="secret", title="未发布", published=False)
    session.add(draft)
    session.commit()
    assert http.get("/courses/secret").status_code == 404


def test_play_permission_gate(client):
    http, session = client
    course = _seed_published_course(session)
    http.post("/auth/sms-code", json={"phone": "13800000003"})
    code = None
    from app.routers.auth import _code_store

    code = _code_store["13800000003"]
    token = http.post("/auth/login", json={"phone": "13800000003", "code": code}).json()[
        "access_token"
    ]
    headers = {"Authorization": f"Bearer {token}"}

    lessons = http.get("/courses/sample-course").json()["chapters"][0]["lessons"]
    preview_id = lessons[0]["id"]
    paid_id = lessons[1]["id"]

    # free preview accessible without purchase
    assert http.get(f"/learning/lessons/{preview_id}/play-url", headers=headers).status_code == 200
    # paid lesson blocked before purchase
    assert http.get(f"/learning/lessons/{paid_id}/play-url", headers=headers).status_code == 403
    # Anonymous previews are public; paid lessons still require login.
    assert http.get(f"/learning/lessons/{preview_id}/play-url").status_code == 200
    assert http.get(f"/learning/lessons/{paid_id}/play-url").status_code == 401


def test_progress_completion_rule(client):
    http, session = client
    course = _seed_published_course(session)
    from app.routers.auth import _code_store

    http.post("/auth/sms-code", json={"phone": "13800000004"})
    token = http.post(
        "/auth/login",
        json={"phone": "13800000004", "code": _code_store["13800000004"]},
    ).json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    lesson_id = http.get("/courses/sample-course").json()["chapters"][0]["lessons"][0]["id"]

    resp = http.post(
        "/learning/progress",
        headers=headers,
        json={"lesson_id": lesson_id, "position_s": 100, "duration_s": 300},
    )
    assert resp.json()["completed"] is False

    resp = http.post(
        "/learning/progress",
        headers=headers,
        json={"lesson_id": lesson_id, "position_s": 280, "duration_s": 300},
    )
    assert resp.json()["completed"] is True


def _login(http, phone="13800000009"):
    code = http.post("/auth/sms-code", json={"phone": phone}).json()["debug_code"]
    token = http.post("/auth/login", json={"phone": phone, "code": code}).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_checkout_grants_access_only_after_payment_and_is_idempotent(client):
    from app.models import Entitlement

    http, session = client
    course = _seed_published_course(session)
    headers = _login(http)
    lessons = http.get("/courses/sample-course").json()["chapters"][0]["lessons"]
    paid_url = f"/learning/lessons/{lessons[1]['id']}/play-url"
    response = http.post("/payments/orders", headers=headers, json={"course_id": course.id, "channel": "wechat"})
    assert response.status_code == 200
    order = response.json()
    assert order["amount_cents"] == 99000
    assert order["pay_payload"]["mode"] == "mock"
    assert http.get(paid_url, headers=headers).status_code == 403
    for _ in range(2):
        assert http.post("/payments/mock/pay", headers=headers, json={"order_no": order["order_no"]}).status_code == 200
    assert http.get(f"/payments/orders/{order['order_no']}", headers=headers).json()["status"] == "paid"
    assert http.get(paid_url, headers=headers).status_code == 200
    assert session.query(Entitlement).count() == 1
    assert http.get("/learning/my", headers=headers).json()[0]["slug"] == course.slug


def test_cannot_pay_another_learners_order(client):
    http, session = client
    course = _seed_published_course(session)
    owner = _login(http)
    other = _login(http, "13800000008")
    order = http.post("/payments/orders", headers=owner, json={"course_id": course.id, "channel": "alipay"}).json()
    assert http.post("/payments/mock/pay", headers=other, json={"order_no": order["order_no"]}).status_code == 404
    assert http.get(f"/payments/orders/{order['order_no']}", headers=owner).json()["status"] == "pending"


def test_sandbox_and_unsigned_callbacks_unavailable_in_production(client, monkeypatch):
    from app.config import settings

    http, session = client
    course = _seed_published_course(session)
    headers = _login(http)
    monkeypatch.setattr(settings, "environment", "prod")
    assert http.post("/payments/mock/pay", headers=headers, json={"order_no": "anything"}).status_code == 404
    assert http.post("/payments/orders", headers=headers, json={"course_id": course.id, "channel": "wechat"}).status_code == 503
    assert http.post("/payments/notify/wechat", json={"order_no": "anything"}).status_code == 503


def test_production_sms_delivery_is_throttled_expiring_and_single_use(client, monkeypatch):
    import httpx

    from app.config import settings
    from app.services import sms

    http, _ = client
    clock = [1_800_000_000]
    delivered = []

    def deliver(url, *, content, headers, timeout):
        import json

        assert url == "https://sms.tencentcloudapi.com/"
        assert headers["Authorization"].startswith("TC3-HMAC-SHA256 Credential=")
        assert headers["X-TC-Action"] == "SendSms"
        payload = json.loads(content)
        assert payload["PhoneNumberSet"] == ["+8613800000012"]
        delivered.append(payload["TemplateParamSet"][0])
        return httpx.Response(200, json={"Response": {"SendStatusSet": [{"Code": "Ok"}]}},
                              request=httpx.Request("POST", url))

    monkeypatch.setattr(settings, "environment", "prod")
    for name in ("sms_secret_id", "sms_secret_key", "sms_app_id", "sms_sign_name", "sms_template_id"):
        monkeypatch.setattr(settings, name, "configured-for-test")
    monkeypatch.setattr(sms.time, "time", lambda: clock[0])
    monkeypatch.setattr(sms.httpx, "post", deliver)
    phone = {"phone": "13800000012"}
    sent = http.post("/auth/sms-code", json=phone)
    assert sent.json() == {"sent": True}
    assert http.post("/auth/sms-code", json=phone).status_code == 429
    assert http.post("/auth/login", json={**phone, "code": delivered[0]}).status_code == 200
    assert http.post("/auth/login", json={**phone, "code": delivered[0]}).status_code == 400

    clock[0] += 60
    assert http.post("/auth/sms-code", json=phone).status_code == 200
    wrong = "000000" if delivered[-1] != "000000" else "999999"
    for _ in range(5):
        assert http.post("/auth/login", json={**phone, "code": wrong}).status_code == 400
    assert http.post("/auth/login", json={**phone, "code": delivered[-1]}).status_code == 400

    clock[0] += 60
    assert http.post("/auth/sms-code", json=phone).status_code == 200
    clock[0] += 300
    assert http.post("/auth/login", json={**phone, "code": delivered[-1]}).status_code == 400


@pytest.mark.parametrize("channel", ["wechat", "alipay"])
def test_signed_merchant_checkout_checks_amount_and_grants_once(client, monkeypatch, tmp_path, channel):
    import base64
    import json
    import time

    import httpx
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import padding, rsa
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM

    from app.config import settings
    from app.models import Entitlement

    http, session = client
    course = _seed_published_course(session)
    headers = _login(http)
    merchant_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    provider_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    private_file, public_file = tmp_path / "merchant.pem", tmp_path / "provider.pem"
    private_file.write_bytes(merchant_key.private_bytes(serialization.Encoding.PEM,
        serialization.PrivateFormat.PKCS8, serialization.NoEncryption()))
    public_file.write_bytes(provider_key.public_key().public_bytes(serialization.Encoding.PEM,
        serialization.PublicFormat.SubjectPublicKeyInfo))
    wechat_key = b"a" * 32
    options = {
        "environment": "prod", "pay_notify_base_url": "https://academy.invalid",
        "wechat_pay_app_id": "wechat-app", "wechat_pay_mch_id": "wechat-merchant",
        "wechat_pay_api_v3_key": wechat_key.decode(), "wechat_pay_merchant_serial": "merchant-serial",
        "wechat_pay_public_key_id": "PUB_KEY_ID_test", "wechat_pay_private_key_file": str(private_file),
        "wechat_pay_public_key_file": str(public_file), "alipay_app_id": "alipay-app",
        "alipay_seller_id": "alipay-seller", "alipay_private_key_file": str(private_file),
        "alipay_public_key_file": str(public_file),
    }
    for name, value in options.items():
        monkeypatch.setattr(settings, name, value)

    def sign(payload):
        return base64.b64encode(provider_key.sign(payload, padding.PKCS1v15(), hashes.SHA256())).decode()

    def signed_wechat_headers(body):
        timestamp, nonce = str(int(time.time())), "sample-nonce"
        return {"Wechatpay-Timestamp": timestamp, "Wechatpay-Nonce": nonce,
                "Wechatpay-Serial": "PUB_KEY_ID_test",
                "Wechatpay-Signature": sign(f"{timestamp}\n{nonce}\n".encode() + body + b"\n")}

    def merchant_post(url, **kwargs):
        if channel == "wechat":
            payload = json.loads(kwargs["content"])
            assert payload["amount"] == {"total": 99000, "currency": "CNY"}
            assert payload["notify_url"].endswith("/payments/notify/wechat")
            assert kwargs["headers"]["Authorization"].startswith("WECHATPAY2-SHA256-RSA2048 ")
            body = b'{"code_url":"weixin://wxpay/bizpayurl?pr=sample"}'
            reply_headers = signed_wechat_headers(body)
        else:
            data = kwargs["data"]
            payload = json.loads(data["biz_content"])
            assert payload["total_amount"] == "990.00"
            assert data["notify_url"].endswith("/payments/notify/alipay")
            value = json.dumps({"code": "10000", "out_trade_no": payload["out_trade_no"],
                                "qr_code": "https://qr.alipay.com/checkout"}).encode()
            body = b'{"alipay_trade_precreate_response":' + value + b',"sign":"' + sign(value).encode() + b'"}'
            reply_headers = {}
        return httpx.Response(200, content=body, headers=reply_headers, request=httpx.Request("POST", url))

    monkeypatch.setattr(httpx, "post", merchant_post)
    created = http.post("/payments/orders", headers=headers, json={"course_id": course.id, "channel": channel})
    assert created.status_code == 200
    order_no = created.json()["order_no"]
    assert created.json()["pay_payload"]["mode"] == "qr"

    def callback(amount, valid=True):
        path = f"/payments/notify/{channel}"
        if channel == "wechat":
            trade = {"appid": "wechat-app", "mchid": "wechat-merchant", "out_trade_no": order_no,
                     "transaction_id": "trade-1", "trade_state": "SUCCESS", "trade_type": "NATIVE",
                     "amount": {"currency": "CNY", "total": amount}}
            nonce = b"abcdefghijkl"
            cipher = AESGCM(wechat_key).encrypt(nonce, json.dumps(trade).encode(), b"transaction")
            body = json.dumps({"event_type": "TRANSACTION.SUCCESS", "resource": {
                "algorithm": "AEAD_AES_256_GCM", "nonce": nonce.decode(), "associated_data": "transaction",
                "ciphertext": base64.b64encode(cipher).decode(),
            }}).encode()
            signature_headers = signed_wechat_headers(body)
            if not valid:
                signature_headers["Wechatpay-Signature"] = "AAAA"
            return http.post(path, content=body, headers=signature_headers)

        form = {"app_id": "alipay-app", "seller_id": "alipay-seller", "out_trade_no": order_no,
                "trade_no": "trade-1", "trade_status": "TRADE_SUCCESS",
                "total_amount": f"{amount // 100}.{amount % 100:02d}"}
        encoded = "&".join(f"{key}={value}" for key, value in sorted(form.items())).encode()
        return http.post(path, data={**form, "sign_type": "RSA2", "sign": sign(encoded) if valid else "AAAA"})

    assert callback(99000, valid=False).status_code == 400
    assert callback(98999).status_code == 400
    assert session.query(Entitlement).count() == 0
    for _ in range(2):
        response = callback(99000)
        assert response.status_code == (204 if channel == "wechat" else 200)
        assert response.text == ("" if channel == "wechat" else "success")
    assert session.query(Entitlement).count() == 1


def test_unpurchased_progress_is_rejected_without_writes(client):
    from app.models import LessonProgress

    http, session = client
    _seed_published_course(session)
    headers = _login(http)
    paid_id = http.get("/courses/sample-course").json()["chapters"][0]["lessons"][1]["id"]
    response = http.post("/learning/progress", headers=headers, json={"lesson_id": paid_id, "position_s": 1, "duration_s": 1})
    assert response.status_code == 403
    assert session.query(LessonProgress).count() == 0


def test_progress_uses_stored_duration(client):
    http, session = client
    _seed_published_course(session)
    headers = _login(http)
    lesson_id = http.get("/courses/sample-course").json()["chapters"][0]["lessons"][0]["id"]
    response = http.post("/learning/progress", headers=headers, json={"lesson_id": lesson_id, "position_s": 1, "duration_s": 1})
    assert response.json()["completed"] is False


def test_unpublished_previews_are_not_public(client):
    http, session = client
    course = _seed_published_course(session)
    lesson = session.query(Lesson).filter(Lesson.is_free_preview.is_(True)).one()
    course.published = False
    session.commit()
    assert http.get(f"/learning/lessons/{lesson.id}/play-url").status_code == 404
