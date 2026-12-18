"""Shared FastAPI dependencies: current learner, admin RBAC gate."""

from fastapi import Depends, Header, HTTPException, status, Request
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import AdminRole, AdminUser, User
from app.services.auth import decode_access_token


def get_current_user(
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> User:
    """Bearer JWT -> learner. 401 when missing/invalid."""

    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "missing bearer token")
    claims = decode_access_token(authorization.removeprefix("Bearer ").strip())
    if not claims or "sub" not in claims:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "invalid token")
    try:
        user_id = int(claims["sub"])
    except (TypeError, ValueError):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "invalid learner token")
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "user not found")
    return user


def get_optional_user(
    request: Request,
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> User | None:
    """Allow anonymous previews; supplied credentials must still be valid."""
    from app.services.local_preview import enabled
    if enabled(request) or authorization is None:
        return None
    return get_current_user(authorization, db)


def get_current_admin(
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> AdminUser:
    """Admin JWT (same issuer, carries role claim)."""

    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "missing bearer token")
    claims = decode_access_token(authorization.removeprefix("Bearer ").strip())
    if not claims or "sub" not in claims or "role" not in claims:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "invalid admin token")
    admin = db.query(AdminUser).filter(AdminUser.username == claims["sub"]).first()
    if admin is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "admin not found")
    if claims.get("token_version", 0) != admin.token_version:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "admin session expired")
    return admin


def require_roles(*roles: AdminRole):
    """RBAC dependency factory: require_current_admin must run first."""

    def checker(admin: AdminUser = Depends(get_current_admin)) -> AdminUser:
        if admin.role not in roles:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "insufficient role")
        return admin

    return checker
