"""Application settings loaded from environment variables (.env supported)."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # Service
    app_name: str = "JINBEI AI Infra Academy"
    environment: str = "dev"  # dev | staging | prod
    local_course_preview: bool = False
    cors_origins: list[str] = ["http://localhost:3000", "http://127.0.0.1:3000", "http://localhost:3210", "http://127.0.0.1:3210", "https://academy.jinbei.com"]
    secret_key: str = "change-me-in-prod"

    # Database
    database_url: str = "sqlite:///./academy.db"  # dev default; prod uses postgres

    # Auth
    jwt_secret: str = "change-me-jwt"
    jwt_expire_minutes: int = 60 * 24 * 14  # 14 days
    admin_session_secret: str = "change-me-admin"

    # Payments (fill with real credentials in prod)
    wechat_pay_mch_id: str = ""
    wechat_pay_app_id: str = ""
    wechat_pay_api_v3_key: str = ""
    alipay_app_id: str = ""
    pay_notify_base_url: str = "https://example.com"  # public https endpoint

    # Tencent Cloud VOD
    vod_secret_id: str = ""
    vod_secret_key: str = ""
    vod_sub_app_id: int = 0

    # SMS
    sms_secret_id: str = ""
    sms_secret_key: str = ""
    sms_app_id: str = ""

    # WeChat MP (公众号 draft box for content distribution)
    wechat_mp_app_id: str = ""
    wechat_mp_secret: str = ""
    wechat_mp_thumb_media_id: str = ""  # permanent cover material id for draft/add

    # Course material attachments root (code samples, zips). In prod this is
    # served by COS/CDN instead; the API route is a dev fallback.
    materials_root: str = ""


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
