"""Send redacted support summaries from a durable outbox."""

import asyncio
import logging
from datetime import UTC, datetime, timedelta
from urllib.parse import parse_qs, urlencode, urlsplit, urlunsplit

import httpx
from sqlalchemy import select, update

from app.config import settings
from app.database import SessionLocal
from app.models import SupportNotification, SupportRequest

log = logging.getLogger(__name__)
MAX_ATTEMPTS = 6
POLL_SECONDS = 8
TOPICS = {
    "course": "选课与试学", "enrollment": "训战营报名", "team": "企业培训",
    "account": "登录与课程访问", "payment": "付款与交付", "refund": "退款与售后", "other": "其他问题",
}


def configured() -> bool:
    try:
        hook = urlsplit(settings.support_wecom_webhook)
        admin = urlsplit(settings.support_admin_url)
        return bool(
            hook.scheme == "https" and hook.netloc == "qyapi.weixin.qq.com"
            and hook.path == "/cgi-bin/webhook/send" and parse_qs(hook.query).get("key")
            and admin.scheme == "https" and admin.hostname and not admin.username and not admin.password
            and admin.path.endswith("/admin") and not admin.query and not admin.fragment
        )
    except ValueError:
        return False


def _deliver(pending: list[tuple[str, str]]) -> None:
    admin = urlsplit(settings.support_admin_url)
    links = []
    for ticket_id, topic in pending:
        query = urlencode({"tab": "support", "ticket": ticket_id})
        url = urlunsplit(admin._replace(query=query))
        links.append(f"- {TOPICS.get(topic, '客户咨询')} · [打开工单]({url})")
    message = f"HoBel 收到 {len(pending)} 条人工咨询\n" + "\n".join(links)
    with httpx.Client(timeout=6, follow_redirects=False) as client:
        response = client.post(settings.support_wecom_webhook, json={
            "msgtype": "markdown", "markdown": {"content": message},
        })
        response.raise_for_status()
        if response.json().get("errcode") != 0:
            raise ValueError("WeCom rejected notification")


def dispatch_due() -> None:
    now = datetime.now(UTC).replace(tzinfo=None)
    eligible = (
        SupportNotification.sent_at.is_(None), SupportNotification.attempts < MAX_ATTEMPTS,
        SupportNotification.next_attempt_at <= now,
    )
    with SessionLocal() as db:
        rows = db.execute(select(
            SupportNotification.ticket_id, SupportRequest.topic, SupportNotification.attempts,
        ).join(SupportRequest, SupportRequest.id == SupportNotification.ticket_id)
            .where(*eligible).order_by(SupportNotification.next_attempt_at).limit(10)).all()
        claimed = []
        for ticket_id, topic, attempts in rows:
            claim = db.execute(update(SupportNotification).where(
                SupportNotification.ticket_id == ticket_id, *eligible,
            ).values(attempts=attempts + 1, next_attempt_at=now + timedelta(seconds=90)))
            if claim.rowcount == 1:
                claimed.append((ticket_id, topic, attempts + 1))
        db.commit()

    if not claimed:
        return
    delivered = False
    try:
        _deliver([(ticket_id, topic) for ticket_id, topic, _ in claimed])
        delivered = True
    except (httpx.HTTPError, ValueError, AttributeError) as error:
        # Provider exceptions may include the secret URL.
        log.warning("Support notification delivery failed (%s)", type(error).__name__)

    with SessionLocal() as db:
        finished = datetime.now(UTC).replace(tzinfo=None)
        for ticket_id, _, attempts in claimed:
            state = {"sent_at": finished} if delivered else {
                "next_attempt_at": finished + timedelta(seconds=15 * 2 ** (attempts - 1)),
            }
            db.execute(update(SupportNotification).where(
                SupportNotification.ticket_id == ticket_id, SupportNotification.attempts == attempts,
            ).values(**state))
        db.commit()


async def run_notifications() -> None:
    while True:
        try:
            if configured():
                await asyncio.to_thread(dispatch_due)
        except Exception as error:
            log.error("Support notification worker failed (%s)", type(error).__name__)
        await asyncio.sleep(POLL_SECONDS)
