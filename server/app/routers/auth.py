"""Learner auth endpoints.

SMS provider is pluggable: dev mode returns the code in the response
(never in prod); prod wires Tencent Cloud SMS in send_sms_code().
"""

import random

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models import User
from app.services.auth import create_access_token

router = APIRouter(prefix="/auth", tags=["auth"])

# dev-only in-memory code store: {phone: code}
_code_store: dict[str, str] = {}


class SmsRequest(BaseModel):
    phone: str = Field(pattern=r"^1[3-9]\d{9}$")


class LoginRequest(BaseModel):
    phone: str = Field(pattern=r"^1[3-9]\d{9}$")
    code: str = Field(min_length=4, max_length=6)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    is_new_user: bool


@router.post("/sms-code")
def send_sms_code(req: SmsRequest, db: Session = Depends(get_db)) -> dict:
    code = f"{random.randint(0, 999999):06d}"
    _code_store[req.phone] = code
    if settings.environment == "prod":
        _send_sms_via_provider(req.phone, code)  # pragma: no cover - provider wiring
        return {"sent": True}
    # dev convenience: return the code so the flow is testable without SMS
    return {"sent": True, "debug_code": code}


@router.post("/login", response_model=TokenResponse)
def login(req: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    expected = _code_store.get(req.phone)
    if not expected or expected != req.code:
        raise HTTPException(400, "invalid or expired code")
    _code_store.pop(req.phone, None)

    user = db.scalars(select_user(req.phone)).one_or_none()
    is_new = user is None
    if is_new:
        user = User(phone=req.phone, nickname=f"学员{req.phone[-4:]}")
        db.add(user)
        db.flush()
    token = create_access_token(str(user.id))
    return TokenResponse(access_token=token, is_new_user=is_new)


def select_user(phone: str):
    from sqlalchemy import select

    return select(User).where(User.phone == phone)


def _send_sms_via_provider(phone: str, code: str) -> None:
    """Wire Tencent Cloud SMS here in prod (qcloud-sdk-python)."""

    raise NotImplementedError("SMS provider not configured")
