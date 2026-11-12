"""Tencent Cloud VOD service layer.

Prod: mints short-lived signed play URLs via the VOD PlayerSignature
(access token flow, app managed mode). Dev: deterministic mock URLs so
the player flow is testable without cloud credentials.

Signing reference: VOD "app managed" playback -
  psign = base64url(payload).sig_hmacsha256(secret_key)
payload = { appId, fileId, currentTimeStamp, playSignValidDuration, urlAccessStatus }
"""

import base64
import hashlib
import hmac
import json
import time
from dataclasses import dataclass

from app.config import settings


class VodService:
    def play_url(self, video_file_id: str) -> str:
        if not video_file_id:
            return ""
        if settings.environment == "prod" and settings.vod_secret_key:
            return self._signed_url(video_file_id)
        return self._mock_url(video_file_id)

    # -- prod path ---------------------------------------------------------

    def _signed_url(self, file_id: str) -> str:
        payload = {
            "appId": settings.vod_sub_app_id,
            "fileId": file_id,
            "currentTimeStamp": int(time.time()),
            "playSignValidDuration": 3600,  # 1h playback window
            "urlAccessStatus": 0,
        }
        psign = self._sign(payload)
        return f"https://player.vod.tencentcloudapi.com/player?fileId={file_id}&psign={psign}"

    def _sign(self, payload: dict) -> str:
        body = base64.urlsafe_b64encode(json.dumps(payload, separators=(",", ":")).encode())
        digest = hmac.new(
            settings.vod_secret_key.encode(), body, hashlib.sha256
        ).digest()
        sig = base64.urlsafe_b64encode(digest).decode().rstrip("=")
        return f"{body.decode().rstrip('=')}.{sig}"

    # -- dev path ----------------------------------------------------------

    # Public sample MP4s so the local player flow is watchable end-to-end
    # without cloud credentials (a testing stub, like Stripe test cards).
    _DEV_SOURCES = (
        "https://test-videos.co.uk/vids/bigbuckbunny/mp4/h264/360/Big_Buck_Bunny_360_10s_1MB.mp4",
        "https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
        "https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
    )

    def _mock_url(self, file_id: str) -> str:
        try:
            idx = int(file_id.rsplit("-", 1)[-1]) % len(self._DEV_SOURCES)
        except ValueError:
            idx = 0
        return self._DEV_SOURCES[idx]


@dataclass
class UploadTicket:
    """VOD upload commit result persisted on the lesson row."""

    file_id: str
    url: str


def vod_service() -> VodService:
    return VodService()
