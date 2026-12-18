"""Shared operations audit for courses, orders, support and workspaces."""

import json

from sqlalchemy.orm import Session

from app.models import AdminUser
from app.models_workspaces import AdminOpLog


def record_operation(
    db: Session,
    admin: AdminUser,
    action: str,
    target_type: str = "",
    target_id: str | int = "",
    detail: dict | None = None,
) -> None:
    encoded = json.dumps(detail or {}, ensure_ascii=False)
    if len(encoded) > 1000:
        encoded = json.dumps({"summary": encoded[:150]}, ensure_ascii=False)
    db.add(AdminOpLog(
        admin_id=admin.id,
        admin_name=admin.username,
        action=action,
        target_type=target_type,
        target_id=str(target_id),
        detail=encoded,
    ))
    db.flush()


def audit_entry(row: AdminOpLog, *, with_note: bool = False) -> dict:
    entry = {
        "id": row.id, "actor": row.admin_name, "action": row.action,
        "target_type": row.target_type, "target_id": row.target_id,
        "created_at": f"{row.created_at.isoformat()}Z",
    }
    if with_note:
        try:
            entry["note"] = json.loads(row.detail or "{}").get("note", "")
        except (ValueError, AttributeError):
            entry["note"] = ""
    return entry
