"""Tencent Cloud SMS delivery and single-use login challenges."""

import hashlib
import hmac
import json
import secrets
import time
from datetime import datetime, timezone

import httpx
from fastapi import HTTPException
from sqlalchemy import update
from sqlalchemy.dialects.postgresql import insert as postgres_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.orm import Session

from app.config import settings
from app.models import SmsLoginChallenge

_SMS_HOST = "sms.tencentcloudapi.com"
_RESEND_SECONDS = 60
_CODE_SECONDS = 300
_MAX_ATTEMPTS = 5


def send_login_code(db: Session, phone: str) -> None:
    if not all((settings.sms_secret_id, settings.sms_secret_key, settings.sms_app_id,
                settings.sms_sign_name, settings.sms_template_id, settings.sms_region)):
        raise HTTPException(503, "SMS provider is not configured")

    now = int(time.time())
    challenge = SmsLoginChallenge
    insert = postgres_insert if db.get_bind().dialect.name == "postgresql" else sqlite_insert
    fields = dict(issued_at=now, expires_at=0, attempts_remaining=0, code_digest=None)
    reservation = insert(challenge).values(phone=phone, **fields).on_conflict_do_update(
        index_elements=[challenge.phone],
        set_=fields,
        where=challenge.issued_at <= now - _RESEND_SECONDS,
    )
    if db.execute(reservation).rowcount != 1:
        raise HTTPException(429, "please wait before requesting another SMS code")
    # Release the reservation's database lock before making the outbound request.
    db.commit()

    code = f"{secrets.randbelow(1_000_000):06d}"
    _send_tencent_sms(phone, code, now)
    db.execute(update(challenge).where(
        challenge.phone == phone,
        challenge.issued_at == now,
    ).values(
        code_digest=_code_digest(phone, code),
        expires_at=int(time.time()) + _CODE_SECONDS,
        attempts_remaining=_MAX_ATTEMPTS,
    ))


def consume_login_code(db: Session, phone: str, code: str) -> bool:
    challenge = SmsLoginChallenge
    active = (
        challenge.phone == phone,
        challenge.expires_at > int(time.time()),
        challenge.attempts_remaining > 0,
        challenge.code_digest.is_not(None),
    )
    consumed = db.execute(update(challenge).where(
        *active, challenge.code_digest == _code_digest(phone, code),
    ).values(code_digest=None, attempts_remaining=0))
    if consumed.rowcount == 1:
        return True

    db.execute(update(challenge).where(*active).values(
        attempts_remaining=challenge.attempts_remaining - 1,
    ))
    # The router raises on invalid credentials, so persist this attempt first.
    db.commit()
    return False


def _code_digest(phone: str, code: str) -> str:
    message = f"academy-sms-login:{phone}:{code}".encode()
    return hmac.digest(settings.secret_key.encode(), message, "sha256").hex()


def _send_tencent_sms(phone: str, code: str, timestamp: int) -> None:
    payload = json.dumps({
        "PhoneNumberSet": [f"+86{phone}"],
        "SmsSdkAppId": settings.sms_app_id,
        "SignName": settings.sms_sign_name,
        "TemplateId": settings.sms_template_id,
        "TemplateParamSet": [code],
    }, ensure_ascii=False, separators=(",", ":")).encode()
    try:
        response = httpx.post(
            f"https://{_SMS_HOST}/",
            content=payload,
            headers=_tencent_headers(payload, timestamp),
            timeout=10,
        )
        response.raise_for_status()
        result = response.json()["Response"]
        statuses = result.get("SendStatusSet", [])
        if len(statuses) != 1 or statuses[0]["Code"] != "Ok":
            raise ValueError("recipient was not accepted")
    except (httpx.HTTPError, ValueError, TypeError, KeyError, AttributeError) as exc:
        raise HTTPException(502, "SMS delivery failed") from exc


def _tencent_headers(payload: bytes, timestamp: int) -> dict[str, str]:
    date = datetime.fromtimestamp(timestamp, timezone.utc).strftime("%Y-%m-%d")
    content_type = "application/json; charset=utf-8"
    signed_headers = "content-type;host"
    payload_hash = hashlib.sha256(payload).hexdigest()
    canonical = f"POST\n/\n\ncontent-type:{content_type}\nhost:{_SMS_HOST}\n\n{signed_headers}\n{payload_hash}"
    scope = f"{date}/sms/tc3_request"
    algorithm = "TC3-HMAC-SHA256"
    string_to_sign = f"{algorithm}\n{timestamp}\n{scope}\n{hashlib.sha256(canonical.encode()).hexdigest()}"
    secret_date = hmac.digest(f"TC3{settings.sms_secret_key}".encode(), date.encode(), "sha256")
    secret_service = hmac.digest(secret_date, b"sms", "sha256")
    secret_signing = hmac.digest(secret_service, b"tc3_request", "sha256")
    signature = hmac.digest(secret_signing, string_to_sign.encode(), "sha256").hex()
    return {
        "Authorization": f"{algorithm} Credential={settings.sms_secret_id}/{scope}, "
                         f"SignedHeaders={signed_headers}, Signature={signature}",
        "Content-Type": content_type,
        "Host": _SMS_HOST,
        "X-TC-Action": "SendSms",
        "X-TC-Version": "2021-01-11",
        "X-TC-Region": settings.sms_region,
        "X-TC-Timestamp": str(timestamp),
    }
