"""Multi-platform content distribution publishers (blueprint Sprint 4).

Strategy per platform: WeChat MP (公众号) uses the official draft-box API
when credentials are configured; every platform falls back to a dev mock
that only records the publish. Publishers return the external article id
so metrics collection can later reconcile against it.

WeChat MP draft flow (developers.weixin.qq.com official docs):
  1. GET /cgi-bin/token (grant_type=client_credential) -> access_token
  2. POST /cgi-bin/draft/add?access_token=...  body {articles:[...]}
     -> media_id (the draft, visible in the MP web console)
  The draft is NOT auto-published; an editor pushes it from the console.
"""

import re
import time
from dataclasses import dataclass
from typing import Protocol

import httpx
from fastapi import HTTPException

from app.config import settings

PLATFORMS = ("wechat", "douyin", "xhs", "bili")

# WeChat MP error codes that mean "credentials/permission problem" and must
# not be retried blindly (from the official global error code table).
_WECHAT_FATAL_CODES = {40001, 40013, 40002, 40164, 48001}


class Publisher(Protocol):
    def publish(self, item: "PublishTask") -> "PublishResult": ...


@dataclass
class PublishTask:
    """One material ready to go out. platform + title + body are required."""

    platform: str
    title: str
    body: str
    media_urls: str = ""
    course_id: int | None = None


@dataclass
class PublishResult:
    ok: bool
    external_id: str = ""
    published_url: str = ""
    error: str = ""


class WechatMpPublisher:
    """公众号草稿箱 publisher; real API only when credentials exist."""

    API = "https://api.weixin.qq.com"

    def __init__(self, client: httpx.Client | None = None):
        self._client = client or httpx.Client(timeout=15.0)

    def publish(self, task: PublishTask) -> PublishResult:
        if not (settings.wechat_mp_app_id and settings.wechat_mp_secret):
            return self._mock(task)
        try:
            token = self._access_token()
            thumb = settings.wechat_mp_thumb_media_id
            if not thumb:
                raise RuntimeError("wechat_mp_thumb_media_id is not configured")
            article = {
                "title": task.title[:64],
                "author": "JINBEI AI Infra Academy",
                "digest": _digest(task.body),
                "content": _html_body(task.body),
                "need_open_comment": 0,
                "only_fans_can_comment": 0,
            }
            resp = self._client.post(
                f"{self.API}/cgi-bin/draft/add",
                params={"access_token": token},
                json={"articles": [article]},
            )
            data = resp.json()
            if data.get("errcode"):
                return PublishResult(
                    ok=False, error=f"wechat draft/add errcode={data['errcode']}: {data.get('errmsg', '')}"
                )
            media_id = data["media_id"]
            return PublishResult(
                ok=True,
                external_id=media_id,
                published_url="",  # draft URL exists only in the MP console
            )
        except (httpx.HTTPError, RuntimeError, ValueError, KeyError) as exc:
            return PublishResult(ok=False, error=f"wechat publish failed: {exc}")

    def _access_token(self) -> str:
        resp = self._client.get(
            f"{self.API}/cgi-bin/token",
            params={
                "grant_type": "client_credential",
                "appid": settings.wechat_mp_app_id,
                "secret": settings.wechat_mp_secret,
            },
        )
        data = resp.json()
        if data.get("errcode") in _WECHAT_FATAL_CODES or "access_token" not in data:
            raise RuntimeError(f"token fetch denied: errcode={data.get('errcode')}")
        return data["access_token"]

    def _mock(self, task: PublishTask) -> PublishResult:
        """Dev fallback: no credentials configured, record-only."""
        return PublishResult(
            ok=True,
            external_id=f"mock-mp-{int(time.time())}",
            published_url=f"https://mp.weixin.qq.com/mock/{task.platform}",
        )


class MockPublisher:
    """Platforms without an official API here (douyin/xhs/bili): record-only."""

    def publish(self, task: PublishTask) -> PublishResult:
        return PublishResult(
            ok=True,
            external_id=f"mock-{task.platform}-{int(time.time())}",
            published_url=f"https://mock-{task.platform}.local/{task.title[:20]}",
        )


_PUBLISHERS: dict[str, Publisher] = {
    "wechat": WechatMpPublisher(),
    "douyin": MockPublisher(),
    "xhs": MockPublisher(),
    "bili": MockPublisher(),
}


def get_publisher(platform: str) -> Publisher:
    if platform not in PLATFORMS:
        raise HTTPException(400, f"unsupported platform: {platform}")
    return _PUBLISHERS[platform]


def _digest(body: str, limit: int = 54) -> str:
    text = re.sub(r"\s+", " ", body).strip()
    return (text[:limit] + "…") if len(text) > limit else text


def _html_body(body: str) -> str:
    """Minimal markdown-ish body -> MP HTML (paragraphs + line breaks)."""
    paragraphs = [p.strip() for p in re.split(r"\n\s*\n", body) if p.strip()]
    return "".join(f"<p style='margin: 1em 0;'>{_inline(p)}</p>" for p in paragraphs) or "<p></p>"


def _inline(text: str) -> str:
    text = text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    return text.replace("\n", "<br/>")
