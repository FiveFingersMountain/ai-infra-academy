"""Application settings loaded from environment variables (.env supported)."""

import os
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict

_ENV_FILE = os.environ.get("ACADEMY_ENV_FILE", ".env")


def _load_env_file_into_os_environ() -> None:
    """Mirror .env keys into os.environ.

    pydantic-settings reads the dotenv file into the Settings object but does
    not populate os.environ. Service modules (workspaces.py, HuaweiProvider)
    read WS_*/HUAWEI_* via os.environ.get(), so a local `uvicorn` run (CWD =
    server/) would silently miss server/.env. Mirror keys here so local config
    behaves like the Docker deploy (real environment variables). Never
    override keys already present: process/compose env wins over .env.
    """
    try:
        with open(_ENV_FILE, encoding="utf-8") as fh:
            for line in fh:
                line = line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                key, _, val = line.partition("=")
                key = key.strip()
                if not key or key in os.environ:
                    continue
                os.environ[key] = val.strip().strip('"').strip("'")
    except OSError:
        pass  # no .env next to CWD -> rely on real environment variables


_load_env_file_into_os_environ()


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
    admin_bootstrap_token: str = ""

    # Payments (fill with real credentials in prod)
    wechat_pay_mch_id: str = ""
    wechat_pay_app_id: str = ""
    wechat_pay_api_v3_key: str = ""
    wechat_pay_merchant_serial: str = ""
    wechat_pay_private_key_file: str = ""
    wechat_pay_public_key_id: str = ""
    wechat_pay_public_key_file: str = ""
    alipay_app_id: str = ""
    alipay_seller_id: str = ""
    alipay_private_key_file: str = ""
    alipay_public_key_file: str = ""
    pay_notify_base_url: str = "https://example.com"  # public https endpoint

    # Tencent Cloud VOD
    vod_secret_id: str = ""
    vod_secret_key: str = ""
    vod_sub_app_id: int = 0

    # SMS
    sms_secret_id: str = ""
    sms_secret_key: str = ""
    sms_app_id: str = ""
    sms_region: str = "ap-guangzhou"
    sms_sign_name: str = ""
    sms_template_id: str = ""

    # WeChat MP (公众号 draft box for content distribution)
    wechat_mp_app_id: str = ""
    wechat_mp_secret: str = ""
    wechat_mp_thumb_media_id: str = ""  # permanent cover material id for draft/add

    # Private WeCom group bot and public HTTPS admin entry for support alerts.
    support_wecom_webhook: str = ""
    support_admin_url: str = ""
    support_ollama_url: str = ""
    support_ollama_model: str = "qwen3:4b"
    support_ai_rules: str = ""
    # 单次模型请求超时（秒）。CPU 推理或小规格服务器可放宽到 60-90。
    support_ai_timeout: float = 16.0
    # 候选召回使用的向量模型（Ollama）。留空或不可用时回退词项匹配。
    support_embed_model: str = "bge-m3"
    # 向量模型首次建目录缓存可能较慢（CPU），单独给更宽裕的超时。
    support_embed_timeout: float = 300.0
    # 候选召回门槛：无任何候选接近问题时直接转人工，避免 4B 模型“硬选”。
    # 余弦低于 support_recall_min_cosine（明显无关），或余弦处于中低区间且词项分也
    # 低于 support_recall_min_bigram 时视为无匹配。明显越界类由 OUT_OF_SCOPE_* 正则先行拦截。
    support_recall_min_cosine: float = 0.45
    support_recall_mid_cosine: float = 0.60
    support_recall_min_bigram: float = 5.0
    # 选择阶段（qwen3:4b）推理参数。CPU 上耗时几乎全在 prompt 长度：
    # 候选 10→6 实测约 20s→2s，裁剪卡片文本再降一档；选对率由 quality probe 校验。
    support_select_candidates: int = 6
    support_select_num_ctx: int = 8192
    support_select_num_predict: int = 40
    support_select_trim: bool = True

    # Course material attachments root (code samples, zips). In prod this is
    # served by COS/CDN instead; the API route is a dev fallback.
    materials_root: str = ""


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()


def validate_prod_settings() -> None:
    """生产环境启动自检：默认密钥/模拟驱动/关键配置缺失时拒绝启动。

    防止裸跑 uvicorn 时静默使用 change-me-* 默认密钥（令牌可伪造），
    或 WS_PROVIDER=local 在生产上误用模拟驱动造成计费/实例失真。
    """
    if settings.environment != "prod":
        return
    problems: list[str] = []
    if settings.secret_key == "change-me-in-prod":
        problems.append("secret_key 仍为默认值 change-me-in-prod")
    if settings.jwt_secret == "change-me-jwt":
        problems.append("jwt_secret 仍为默认值 change-me-jwt")
    if settings.admin_session_secret == "change-me-admin":
        problems.append("admin_session_secret 仍为默认值 change-me-admin")
    if os.environ.get("WS_PROVIDER", "local") == "local":
        problems.append("WS_PROVIDER 必须为 huawei（生产禁止使用 local 模拟驱动）")
    if not settings.pay_notify_base_url.startswith("https://"):
        problems.append("pay_notify_base_url 必须是 https 回调地址")
    if problems:
        raise RuntimeError(
            "生产环境启动自检失败：\n  - " + "\n  - ".join(problems)
        )
