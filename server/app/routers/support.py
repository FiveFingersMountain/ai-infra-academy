"""Public intake and role-restricted support inbox."""

import re
from datetime import UTC, datetime, timedelta
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import func, or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import require_roles
from app.models import AdminRole, AdminUser, SupportNotification, SupportRequest
from app.models_workspaces import AdminOpLog
from app.services.admin_ops import audit_entry, record_operation
from app.services.support_ai import answer as answer_support
from app.services.support_notifications import configured

router = APIRouter(tags=["support"])
operator = require_roles(AdminRole.OWNER, AdminRole.OPS)
Topic = Literal["course", "enrollment", "team", "account", "payment", "refund", "other"]
TicketStatus = Literal["pending", "in_progress", "handled"]
ENTERPRISE = or_(SupportRequest.topic == "team", SupportRequest.audience == "team")


class SupportQuestion(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    question: str = Field(min_length=2, max_length=160)


@router.post("/support/answer")
def public_answer(payload: SupportQuestion, response: Response) -> dict:
    response.headers["Cache-Control"] = "no-store"
    status, answers = answer_support(payload.question)
    return {"status": status, "answers": answers}


class RequestMessage(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    id: UUID
    topic: Topic
    course: str = Field(default="", max_length=64, pattern=r"^[a-z0-9-]*$")
    audience: Literal["", "personal", "team"] = ""
    contact: str = Field(min_length=5, max_length=160)
    message: str = Field(min_length=5, max_length=1200)
    consent: Literal[True]

    @field_validator("contact")
    @classmethod
    def contact_channel(cls, value: str) -> str:
        if not re.fullmatch(r"(?:1[3-9]\d{9}|[^@\s]+@[^@\s]+\.[^@\s]+)", value):
            raise ValueError("请填写有效的邮箱或中国大陆手机号")
        return value.lower()


def _receipt(ticket: SupportRequest, fields: dict) -> dict:
    if any(getattr(ticket, key) != value for key, value in fields.items()):
        raise HTTPException(409, "工单编号已使用，请重新提交")
    return {"id": ticket.id}


@router.post("/support/requests", status_code=201)
def create_request(payload: RequestMessage, db: Session = Depends(get_db)) -> dict:
    ticket_id = str(payload.id)
    fields = payload.model_dump(exclude={"id", "consent"})
    existing = db.get(SupportRequest, ticket_id)
    if existing:
        return _receipt(existing, fields)

    recent = db.scalar(select(func.count()).select_from(SupportRequest).where(
        SupportRequest.contact == payload.contact,
        SupportRequest.created_at >= datetime.now(UTC).replace(tzinfo=None) - timedelta(hours=1),
    ))
    if recent >= 5:
        raise HTTPException(429, "提交过于频繁，请稍后重试")

    ticket = SupportRequest(id=ticket_id, **fields)
    db.add(ticket)
    try:
        if configured():
            db.flush()
            db.add(SupportNotification(ticket_id=ticket_id))
        db.commit()
    except IntegrityError:
        db.rollback()
        existing = db.get(SupportRequest, ticket_id)
        if existing:
            return _receipt(existing, fields)
        raise
    return {"id": ticket_id}


@router.get("/admin/support/requests", dependencies=[Depends(operator)])
def list_requests(
    response: Response,
    handled: bool = False,
    state: TicketStatus | None = None,
    enterprise: bool = False,
    page: int = Query(1, ge=1, le=1000),
    db: Session = Depends(get_db),
) -> dict:
    response.headers["Cache-Control"] = "no-store"
    conditions = [SupportRequest.status == state] if state else [
        SupportRequest.status == "handled" if handled else SupportRequest.status != "handled",
    ]
    if enterprise:
        conditions.append(ENTERPRISE)
    size = 25
    total = db.scalar(select(func.count()).select_from(SupportRequest).where(*conditions))
    rows = db.scalars(select(SupportRequest).where(*conditions).order_by(
        SupportRequest.created_at.desc(), SupportRequest.id
    ).offset((page - 1) * size).limit(size))
    return {"total": total, "page_size": size, "items": [_ticket(row) for row in rows]}


def _ticket(row: SupportRequest) -> dict:
    return {
        "id": row.id, "topic": row.topic, "course": row.course, "audience": row.audience,
        "contact": row.contact, "message": row.message, "status": row.status, "revision": row.revision,
        "created_at": f"{row.created_at.isoformat()}Z",
    }


def _get_ticket(db: Session, ticket_id: UUID) -> SupportRequest:
    row = db.get(SupportRequest, str(ticket_id))
    if row is None:
        raise HTTPException(404, "工单不存在")
    return row


@router.get("/admin/support/requests/{ticket_id}", dependencies=[Depends(operator)])
def request_detail(ticket_id: UUID, response: Response, db: Session = Depends(get_db)) -> dict:
    response.headers["Cache-Control"] = "no-store"
    row = _get_ticket(db, ticket_id)
    history = db.scalars(select(AdminOpLog).where(
        AdminOpLog.target_type == "support", AdminOpLog.target_id == row.id,
    ).order_by(AdminOpLog.id.desc()).limit(30))
    return {**_ticket(row), "history": [audit_entry(event, with_note=True) for event in history]}


class RequestUpdate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    state: TicketStatus
    revision: int = Field(ge=0)
    note: str = Field(min_length=1, max_length=300, pattern=r"^[^\x00-\x08\x0b\x0c\x0e-\x1f]+$")


@router.patch("/admin/support/requests/{ticket_id}")
def update_request(
    ticket_id: UUID, payload: RequestUpdate, admin: AdminUser = Depends(operator),
    db: Session = Depends(get_db),
) -> dict:
    row = _get_ticket(db, ticket_id)
    _save_update(db, row, payload, admin)
    return _ticket(row)


def _save_update(db: Session, row: SupportRequest, payload: RequestUpdate, admin: AdminUser) -> None:
    handled_at = None
    if payload.state == "handled":
        handled_at = row.handled_at or datetime.now(UTC).replace(tzinfo=None)
    updated = db.execute(update(SupportRequest).where(
        SupportRequest.id == row.id, SupportRequest.revision == payload.revision,
    ).values(status=payload.state, handled_at=handled_at, revision=payload.revision + 1))
    if updated.rowcount != 1:
        raise HTTPException(409, "工单已被更新，请刷新后再保存")
    record_operation(db, admin, f"support.{payload.state}", "support", row.id, {"note": payload.note})
    db.refresh(row)


@router.patch("/admin/support/requests/{ticket_id}/handle")
def mark_handled(ticket_id: UUID, admin: AdminUser = Depends(operator), db: Session = Depends(get_db)) -> dict:
    row = _get_ticket(db, ticket_id)
    if row.status != "handled":
        _save_update(db, row, RequestUpdate(state="handled", revision=row.revision, note="标记已处理"), admin)
    return {"id": row.id, "handled": True}
