"""Learner authentication with Tencent Cloud SMS outside development."""

import secrets

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models import User
from app.services.auth import create_access_token
from app.services.sms import consume_login_code, send_login_code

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
    if settings.environment != "dev":
        send_login_code(db, req.phone)
        return {"sent": True}
    code = f"{secrets.randbelow(1_000_000):06d}"
    _code_store[req.phone] = code
    return {"sent": True, "debug_code": code}


@router.post("/login", response_model=TokenResponse)
def login(req: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    if settings.environment == "dev":
        valid = _code_store.get(req.phone) == req.code
        if valid:
            _code_store.pop(req.phone, None)
    else:
        valid = consume_login_code(db, req.phone, req.code)
    if not valid:
        raise HTTPException(400, "invalid or expired code")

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
