"""Workspace environment platform core.

Responsibilities
----------------
- Flavor & course plan catalog (prices in cents/minute).
- Pluggable provider adapters. The platform is designed to rent cloud
  capacity (Tencent / Huawei / Aliyun), NOT to self-host servers:
  * LocalProvider  - dev/simulation driver so the whole admin flow is
                     testable without cloud credentials.
  * HuaweiProvider - production adapter (昇腾优先): rents Huawei Cloud
                     ECS GPU/NPU instances via AK/SK-signed REST calls.
                     Cloud provisioning is asynchronous: provision()
                     issues the create call, the scheduler tick polls
                     (provider.poll) until the instance is ACTIVE and has
                     a public IP, then the workspace flips to RUNNING and
                     billing starts. Tencent/Aliyun stay skeleton adapters.
- Quota & billing: baseline minutes per course + admin top-ups; cost is
  accrued every scheduler tick at the flavor rate into the ledger.
- Idle suspension (default 15 min), daily force recycle, capacity queueing
  so learners get a "queued" state instead of a failed start (success-rate
  friendly under load), and cost alert rules.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import socket
import threading
import time
from datetime import datetime, timedelta
from typing import Any
from urllib.parse import parse_qsl, quote, urlsplit

import httpx

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import User
from app.models_workspaces import (
    CostAlertEvent,
    CostAlertRule,
    SchedulerLease,
    VendorKind,
    Workspace,
    WorkspaceLedger,
    WorkspacePool,
    WorkspaceQuotaGrant,
    WsStatus,
)

# ---------------------------------------------------------------------------
# Runtime configuration (env-overridable, no codex-touched files involved)
# ---------------------------------------------------------------------------


def _env_int(name: str, default: int) -> int:
    try:
        return int(os.environ.get(name, str(default)))
    except (TypeError, ValueError):
        return default


TICK_SECONDS = _env_int("WS_TICK_SECONDS", 60)
IDLE_TIMEOUT_MINUTES = _env_int("WS_IDLE_TIMEOUT_MINUTES", 15)
RECYCLE_HOUR = _env_int("WS_RECYCLE_HOUR", 7)  # 07:00 daily force recycle
# 孤儿实例清理频率：每 N 个 tick 做一次云上实例对账（默认 30 tick ≈ 30 分钟）
ORPHAN_SWEEP_TICKS = _env_int("WS_ORPHAN_SWEEP_TICKS", 30)
# 调度器单例租约时长：持有者每个 tick 续租；进程崩溃后到期由其他 worker 接管
SCHEDULER_LEASE_SECONDS = max(90, TICK_SECONDS * 2)
PROVIDER = os.environ.get("WS_PROVIDER", "local")  # local|tencent|huawei|aliyun
# Demo/local sandbox: when set, LocalProvider hands out this browser URL
# (e.g. http://localhost:8080 -> a real code-server container) instead of the
# synthetic *.academy.lan host. Empty = keep the synthetic URL (tests/CI).
LOCAL_BASE_URL = os.environ.get("WS_LOCAL_BASE_URL", "").strip().rstrip("/")

# Capacity defaults (30-concurrent-learner preset).
#
# IMPORTANT: pool limit is a concurrency GATE, not a reserved capacity — no
# cloud instance is pre-purchased, so a larger gate costs nothing. The real
# cost ceiling comes from per-course quota (e.g. 480 min) and the idle/force
# reclaim rules. For a 30-learner class the worst-case GPU bill is bounded:
#   30 cards x 8 h x ~1.8 CNY/h = ~432 CNY per batch.
# So set the gate high enough that learners never queue; the actual ceiling
# becomes the cloud account's GPU quota (request it when opening the class).
DEFAULT_POOL_LIMITS = {
    "cpu": 0,        # 0 = unlimited
    "nvidia": _env_int("WS_NVIDIA_CAPACITY", 30),
    "ascend": _env_int("WS_ASCEND_CAPACITY", 6),
}
MAX_QUEUED = _env_int("WS_MAX_QUEUED", 40)

# ---------------------------------------------------------------------------
# Flavor catalog (prices in cents per minute; CPU is free)
# ---------------------------------------------------------------------------

FLAVORS: dict[str, dict[str, Any]] = {
    "a1.cpu.small": {
        "name": "CPU 沙箱 2C4G",
        "vendor": VendorKind.CPU,
        "price_per_min": 0,
        "mem_gib": 4,
        "cpu": 2,
        "desc": "免费 CPU 沙箱：code-server + Docker，适合工程底座/RAG 阅读实验",
    },
    "a1.cpu.medium": {
        "name": "CPU 沙箱 4C8G",
        "vendor": VendorKind.CPU,
        "price_per_min": 0,
        "mem_gib": 8,
        "cpu": 4,
        "desc": "免费 CPU 沙箱增强档：并行构建、小规模检索评测",
    },
    "b1.gpu-24g": {
        "name": "GPU 24G（NVIDIA 4090 / A10）",
        "vendor": VendorKind.NVIDIA,
        "price_per_min": 3,  # ≈ ¥1.8/时（抢占式，以云厂商实际为准）
        "mem_gib": 24,
        "cpu": 8,
        "desc": "主推档：7B 量化推理、LoRA/小模型训练、PagedAttention 实验",
    },
    "b1.ascend-16g": {
        "name": "昇腾 16G（910B NPU 推理）",
        "vendor": VendorKind.ASCEND,
        "price_per_min": 3,  # ≈ ¥1.8/时（华为云昇腾按量，以实际为准）
        "mem_gib": 16,
        "cpu": 8,
        "desc": "昇腾推理档：vLLM-Ascend/MindIE + Qwen2.5-7B，与 NVIDIA 同课程互换",
    },
    "c1.gpu-80g": {
        "name": "GPU 80G（NVIDIA A100/H100）",
        "vendor": VendorKind.NVIDIA,
        "price_per_min": 20,  # ≈ ¥12/时（按量，以云厂商实际为准）
        "mem_gib": 80,
        "cpu": 16,
        "desc": "高阶档：7B 全参演示、大 batch 训练、多卡通信实验",
    },
    "c1.ascend-64g": {
        "name": "昇腾 64G（910B 训练）",
        "vendor": VendorKind.ASCEND,
        "price_per_min": 20,
        "mem_gib": 64,
        "cpu": 16,
        "desc": "昇腾训练档：910B 多卡、LoRA 分布式训练实验",
    },
}

# ---------------------------------------------------------------------------
# Course -> environment plan (baseline quota + preferred flavor + image)
# Quota numbers are the "附赠额度" advertised on the course page.
# ---------------------------------------------------------------------------

COURSE_PLAN: dict[str, dict[str, Any]] = {
    "ai-infra-fieldguide": {"flavor": "a1.cpu.small", "gpu_minutes": 0, "image": "academy/cpu:u2", "title": "图解手册资料包"},
    "u1-job-map": {"flavor": "a1.cpu.small", "gpu_minutes": 0, "image": "academy/cpu:u2", "title": "岗位地图与学习诊断"},
    "g1-major-map": {"flavor": "a1.cpu.small", "gpu_minutes": 0, "image": "academy/cpu:u2", "title": "专业与方向地图"},
    "rag-production": {"flavor": "b1.gpu-24g", "gpu_minutes": 240, "image": "academy/rag:docpilot-v1", "title": "RAG 从入门到生产"},
    "g2-prep-camp": {"flavor": "b1.gpu-24g", "gpu_minutes": 480, "image": "academy/rag:docpilot-v1", "title": "大学先修：第一个 AI 工程作品"},
    "u2-foundation-camp": {"flavor": "a1.cpu.medium", "gpu_minutes": 240, "image": "academy/cpu:u2", "title": "AI 工程底座"},
    "u3-employment-camp": {"flavor": "b1.gpu-24g", "gpu_minutes": 480, "image": "academy/infer:vllm-7b-q4", "title": "AI Infra 作品集实战营"},
    "u4-advanced-track": {"flavor": "b1.gpu-24g", "gpu_minutes": 480, "image": "academy/train:torch-lora", "title": "高阶方向：工程研究项目"},
    "p1-inference-specialty": {"flavor": "b1.gpu-24g", "gpu_minutes": 480, "image": "academy/infer:vllm-7b-q4", "title": "vLLM / SGLang 推理优化"},
    "p2-inference-system": {"flavor": "b1.gpu-24g", "gpu_minutes": 480, "image": "academy/infer:vllm-7b-q4", "title": "生产级推理系统设计"},
    "p3-platform-system": {"flavor": "b1.gpu-24g", "gpu_minutes": 480, "image": "academy/platform:k8s-lab", "title": "GPU 算力平台与调度"},
    "p4-training-rl-infra": {"flavor": "b1.gpu-24g", "gpu_minutes": 480, "image": "academy/train:torch-lora", "title": "分布式训练与 RL Infra"},
    "b1-enterprise": {"flavor": "", "gpu_minutes": 0, "image": "", "title": "企业内训与工程方案评审"},
}

# Ascend variants offered alongside NVIDIA for the same course body.
ASCEND_ALT: dict[str, str] = {
    "rag-production": "b1.ascend-16g",
    "p1-inference-specialty": "b1.ascend-16g",
    "p2-inference-system": "b1.ascend-16g",
    "p3-platform-system": "b1.ascend-16g",
    "p4-training-rl-infra": "c1.ascend-64g",
}

# ---------------------------------------------------------------------------
# Provider adapters
# ---------------------------------------------------------------------------


class ProviderError(RuntimeError):
    pass


class BaseProvider:
    name = "base"
    # Cloud adapters (Huawei ...) build instances asynchronously: provision()
    # issues the create call and the workspace stays STARTING; the scheduler
    # calls poll() every tick until it reports ready (or raises on failure).
    async_provision = False

    def available(self) -> bool:
        return False

    def provision(self, ws: Workspace) -> None:
        """Create the cloud instance; sets instance_id / access_url / region.
        Raises ProviderError on failure (caller marks the workspace ERROR)."""
        raise NotImplementedError

    def poll(self, ws: Workspace) -> bool:
        """Async adapters: True = instance ready (access_url filled), False =
        still building, ProviderError = failed. Local adapters are instant."""
        return True

    def stop(self, ws: Workspace) -> None:
        raise NotImplementedError

    def start(self, ws: Workspace) -> None:
        raise NotImplementedError

    def destroy(self, ws: Workspace) -> None:
        raise NotImplementedError


class LocalProvider(BaseProvider):
    """Dev/simulation driver.

    Simulates the full lifecycle without touching a real cloud: state is
    tracked on the workspace rows themselves, provisioning is instant, and
    the access url/token are synthetic. Enables complete testing of the
    admin flow (quota, billing, idle suspend, recycle, capacity, alerts).
    """

    name = "local"

    def available(self) -> bool:
        return True

    def provision(self, ws: Workspace) -> None:
        ws.instance_id = f"sim-{ws.id}-{secrets.token_hex(4)}"
        ws.access_url = LOCAL_BASE_URL or f"https://ws-{ws.id}-{ws.course_slug}.academy.lan"
        ws.access_token = "dev-" + secrets.token_urlsafe(16)
        ws.region = "sim-east-1"
        ws.last_error = ""

    # Lifecycle ops are no-ops in the simulation driver (state lives on the
    # workspace row); the cloud adapter replaces these with real API calls.
    def stop(self, ws: Workspace) -> None:
        return None

    def start(self, ws: Workspace) -> None:
        return None

    def destroy(self, ws: Workspace) -> None:
        return None


class CloudProvider(BaseProvider):
    """Skeleton adapters for Tencent / Aliyun (Huawei has its own adapter).

    Enable by setting WS_PROVIDER=tencent|aliyun and providing the vendor
    credentials. Wiring points map 1:1 to the vendor SDK. For 昇腾 use
    WS_PROVIDER=huawei (HuaweiProvider below) with an Ascend 910B flavor;
    the p1-trustworthy profiles/ascend-a2.json documents the image digest.
    """

    name = "cloud"
    async_provision = True

    def __init__(self, vendor: str):
        self.vendor = vendor

    def available(self) -> bool:
        creds = {
            "tencent": ["TENCENT_SECRET_ID", "TENCENT_SECRET_KEY"],
            "aliyun": ["ALIYUN_ACCESS_KEY", "ALIYUN_SECRET_KEY"],
        }.get(self.vendor, [])
        return all(os.environ.get(k) for k in creds)

    def provision(self, ws: Workspace) -> None:
        if self.vendor == "tencent":
            raise ProviderError("tencent adapter: credentials ok, API wiring pending")
        if self.vendor == "aliyun":
            raise ProviderError("aliyun adapter: credentials ok, API wiring pending")
        raise ProviderError(f"unknown cloud vendor {self.vendor}")

    def poll(self, ws: Workspace) -> bool:
        raise ProviderError(f"{self.vendor} adapter not wired yet")


def _safe_json(resp: httpx.Response) -> str:
    try:
        return json.dumps(resp.json(), ensure_ascii=False)
    except Exception:
        return resp.text[:200]


class HuaweiSigner:
    """华为云 AK/SK 请求签名（SDK-HMAC-SHA256）。

    与华为云官方 SDK 的签名算法一致，纯标准库实现：
      canonical request = METHOD + '\\n' + uri + '\\n' + query + '\\n'
                          + canonical headers + '\\n' + signed headers + '\\n'
                          + hex(sha256(body))
      string to sign    = 'SDK-HMAC-SHA256' + '\\n' + x-sdk-date + '\\n'
                          + hex(sha256(canonical request))
      派生密钥链：kDate(YYYYMMDD) -> kRegion -> kService -> kSigning('sdk_request')
    参考华为云 ECS API「请求签名」章节；首次联调用 deploy/workspace/huawei_smoke.py
    验证签名（GET 只读接口）后再开通创建。
    """

    def __init__(self, ak: str, sk: str):
        self.ak = ak
        self.sk = sk

    @staticmethod
    def _quote(value: str) -> str:
        return quote(value, safe="-_.~")

    def sign(
        self,
        method: str,
        url: str,
        service: str,
        region: str,
        body: bytes | None = None,
        headers: dict[str, str] | None = None,
        x_sdk_date: str | None = None,
    ) -> dict[str, str]:
        parts = urlsplit(url)
        host = parts.netloc or parts.hostname or ""
        path = parts.path or "/"
        query = dict(parse_qsl(parts.query, keep_blank_values=True))
        content_type = (headers or {}).get("content-type") or "application/json"
        payload_hash = hashlib.sha256(body or b"").hexdigest()
        x_date = x_sdk_date or datetime.utcnow().strftime("%Y%m%dT%H%M%SZ")

        canonical_uri = quote(path, safe="/-_.~")  # '/' 保留，其余按 RFC3986 编码
        canonical_query = "&".join(
            f"{self._quote(k)}={self._quote(str(query[k]))}" for k in sorted(query)
        )
        signed_names = ["content-type", "host", "x-sdk-date"]
        canonical_headers = (
            f"content-type:{content_type}\n"
            f"host:{host}\n"
            f"x-sdk-date:{x_date}\n"
        )
        signed_headers = ";".join(signed_names)
        canonical_request = (
            f"{method.upper()}\n{canonical_uri}\n{canonical_query}\n"
            f"{canonical_headers}\n{signed_headers}\n{payload_hash}"
        )
        string_to_sign = (
            f"SDK-HMAC-SHA256\n{x_date}\n"
            f"{hashlib.sha256(canonical_request.encode()).hexdigest()}"
        )

        date = x_date[:8]
        k_date = hmac.new(self.sk.encode(), date.encode(), hashlib.sha256).digest()
        k_region = hmac.new(k_date, region.encode(), hashlib.sha256).digest()
        k_service = hmac.new(k_region, service.encode(), hashlib.sha256).digest()
        k_signing = hmac.new(k_service, b"sdk_request", hashlib.sha256).digest()
        signature = hmac.new(k_signing, string_to_sign.encode(), hashlib.sha256).hexdigest()
        authorization = (
            f"SDK-HMAC-SHA256 Credential={self.ak}/{date}/{region}/{service}/sdk_request, "
            f"SignedHeaders={signed_headers}, Signature={signature}"
        )
        return {
            "x-sdk-date": x_date,
            "authorization": authorization,
            "content-type": content_type,
            "host": host,
        }


class HuaweiProvider(BaseProvider):
    """华为云（昇腾优先）生产适配器 —— 按量租用 ECS GPU/NPU，不自购服务器。

    生命周期：
      provision()  下发创建实例请求并解析 server_id（异步），写 instance_id /
                   access_token（code-server 密码随 user_data 注入）；
      scheduler    每 tick 调 poll() 轮询，实例 ACTIVE 且拿到公网 IP 后回写
                   access_url，工作区置 RUNNING 开始计费；超时判失败进 ERROR。
      stop/start   实例软关机/开机（保留数据卷，停止计费）。
      destroy()    删除实例 + 弹性 IP（reset / recycle 用，默认连数据卷删）。

    配置（环境变量，全部可覆盖）：
      HUAWEI_ACCESS_KEY / HUAWEI_SECRET_KEY  必填 AK/SK
      HUAWEI_PROJECT_ID   必填，IAM 项目 ID
      HUAWEI_VPC_ID / HUAWEI_SUBNET_ID      必填，实例网络
      HUAWEI_REGION       默认 cn-north-4（昇腾资源一般在此区）
      HUAWEI_SECURITY_GROUP  默认 default（需放行 HUAWEI_CODE_PORT）
      HUAWEI_ECS_ENDPOINT 默认 https://ecs.<region>.myhuaweicloud.com
      HUAWEI_CODE_PORT    默认 8080（预烘焙镜像内 code-server 端口）
      HUAWEI_EIP_BANDWIDTH 默认 10 Mbps（流量计费，控制成本）
      HUAWEI_FLAVOR_<LOGICAL> 档位 -> 账号内实际 ECS flavor（GPU/NPU 必配）
      HUAWEI_IMAGE_<TAG>   课程镜像 tag -> 账号内镜像 UUID（必配）
      HUAWEI_ASCEND_IMAGE_DIGEST  昇腾镜像 digest（参照 ascend-a2 runbook）
      HUAWEI_ASCEND_SKIP_DIGEST=1  首次联调跳过 digest 校验
      HUAWEI_SWR_ENDPOINT  做 digest 校验时必填（https://swr.<region>.myhuaweicloud.com）
      HUAWEI_POLL_MAX_MINUTES 默认 30，创建超时判失败
    """

    name = "huawei"
    async_provision = True

    # logical flavor -> env key for the account's actual ECS flavor ID
    _FLAVOR_ENV = {
        "a1.cpu.small": "HUAWEI_FLAVOR_A1_CPU_SMALL",
        "a1.cpu.medium": "HUAWEI_FLAVOR_A1_CPU_MEDIUM",
        "b1.gpu-24g": "HUAWEI_FLAVOR_B1_GPU_24G",
        "c1.gpu-80g": "HUAWEI_FLAVOR_C1_GPU_80G",
        "b1.ascend-16g": "HUAWEI_FLAVOR_B1_ASCEND_16G",
        "c1.ascend-64g": "HUAWEI_FLAVOR_C1_ASCEND_64G",
    }
    # CPU 沙箱给通用 x86 ECS 默认值；GPU/NPU 规格留空 -> 明确报错让运维按账号实际可用配置
    _FLAVOR_DEFAULTS = {
        "a1.cpu.small": "c6.large.2",    # 2C4G
        "a1.cpu.medium": "c6.xlarge.2",  # 4C8G
        "b1.gpu-24g": "",
        "c1.gpu-80g": "",
        "b1.ascend-16g": "",
        "c1.ascend-64g": "",
    }

    def __init__(self) -> None:
        self.ak = os.environ.get("HUAWEI_ACCESS_KEY", "")
        self.sk = os.environ.get("HUAWEI_SECRET_KEY", "")
        self.region = os.environ.get("HUAWEI_REGION", "cn-north-4")
        self.project_id = os.environ.get("HUAWEI_PROJECT_ID", "").strip()
        self.vpc_id = os.environ.get("HUAWEI_VPC_ID", "").strip()
        self.subnet_id = os.environ.get("HUAWEI_SUBNET_ID", "").strip()
        self.security_group = os.environ.get("HUAWEI_SECURITY_GROUP", "default").strip()
        self.ecs_endpoint = os.environ.get(
            "HUAWEI_ECS_ENDPOINT", f"https://ecs.{self.region}.myhuaweicloud.com"
        ).rstrip("/")
        self.swr_endpoint = os.environ.get("HUAWEI_SWR_ENDPOINT", "").rstrip("/")
        self.code_port = _env_int("HUAWEI_CODE_PORT", 8080)
        self.eip_bandwidth = _env_int("HUAWEI_EIP_BANDWIDTH", 10)
        self.http_timeout = _env_int("HUAWEI_HTTP_TIMEOUT", 30)
        self.poll_max_seconds = _env_int("HUAWEI_POLL_MAX_MINUTES", 30) * 60
        self.ascend_digest = os.environ.get("HUAWEI_ASCEND_IMAGE_DIGEST", "").strip().lower()
        self.skip_digest = os.environ.get("HUAWEI_ASCEND_SKIP_DIGEST", "0").strip().lower() in ("1", "true", "yes")
        self._signer = HuaweiSigner(self.ak, self.sk)
        self._build_started: dict[int, float] = {}

    def available(self) -> bool:
        return bool(self.ak and self.sk)

    # -- request helpers ---------------------------------------------------

    def _signed_request(
        self, method: str, url: str, service: str = "ecs", body: dict[str, Any] | None = None
    ) -> httpx.Response:
        payload = json.dumps(body, ensure_ascii=False).encode() if body is not None else None
        headers = self._signer.sign(
            method, url, service, self.region, payload, {"content-type": "application/json"}
        )
        with httpx.Client(timeout=self.http_timeout) as client:
            resp = client.request(method, url, headers=headers, content=payload)
        if resp.status_code >= 400:
            raise ProviderError(
                f"华为云 {service} API {resp.status_code}: {_safe_json(resp)[:240]}"
            )
        return resp

    def _flavor_id(self, ws: Workspace) -> str:
        env_key = self._FLAVOR_ENV.get(ws.flavor)
        if env_key is None:
            raise ProviderError(f"未知档位 {ws.flavor}，无法映射华为云实例规格")
        raw = (os.environ.get(env_key, "").strip()
               or self._FLAVOR_DEFAULTS.get(ws.flavor, "").strip())
        if not raw:
            raise ProviderError(
                f"华为云档位 {ws.flavor} 未映射实例规格：请在环境变量 {env_key} 配置账号内实际可用的 "
                "flavor ID（控制台购买页选规格后从 URL 获取；昇腾选 NPU 加速型 910B 系列）。"
            )
        return raw

    def _image_ref(self, tag: str) -> str:
        env_key = "HUAWEI_IMAGE_" + re.sub(r"[^A-Za-z0-9]", "_", tag).upper()
        ref = os.environ.get(env_key, "").strip()
        if not ref:
            raise ProviderError(
                f"课程镜像 {tag} 未在华为云登记：请在环境变量 {env_key} 配置镜像 UUID "
                "（预烘焙镜像导入账号后，从镜像列表获取 ID）。"
            )
        return ref

    # -- ascnd image digest gate (p1 ascend-a2 runbook) ---------------------

    def _verify_ascend_digest(self, ws: Workspace) -> None:
        if ws.vendor != VendorKind.ASCEND or self.skip_digest:
            return
        if not self.ascend_digest:
            raise ProviderError(
                "昇腾档位需要镜像 digest 校验：请在 HUAWEI_ASCEND_IMAGE_DIGEST 配置账号内昇腾镜像的 "
                "实际 digest（参照 p1-trustworthy/profiles/ascend-a2.json 的 image_digest 字段；"
                "首次联调可设 HUAWEI_ASCEND_SKIP_DIGEST=1 跳过）。"
            )
        if not self.swr_endpoint:
            raise ProviderError(
                "昇腾 digest 校验需要 HUAWEI_SWR_ENDPOINT（如 https://swr.cn-north-4.myhuaweicloud.com）"
            )
        actual = self._fetch_swr_digest(ws.image)
        expected = self.ascend_digest
        if not (actual and (actual == expected or actual.startswith(expected) or expected.startswith(actual))):
            raise ProviderError(
                f"昇腾镜像 {ws.image} digest 校验失败：期望 {expected}，SWR 实际 {actual}。"
                "请确认 HUAWEI_IMAGE_* 指向的是 runbook 校验过的版本。"
            )

    def _fetch_swr_digest(self, tag: str) -> str:
        repo, _, ref = tag.partition(":")
        if not ref:
            ref = "latest"
        url = f"{self.swr_endpoint}/v2/{repo}/manifests/{ref}"
        data = self._signed_request("GET", url, service="swr").json()
        digest = (data.get("digest") or "").strip()
        if not digest:
            for m in data.get("manifests", []):
                if m.get("digest"):
                    digest = m["digest"]
                    break
        return digest.lstrip("sha256:").lower()

    # -- lifecycle -----------------------------------------------------------

    def provision(self, ws: Workspace) -> None:
        if not self.project_id:
            raise ProviderError("华为云缺少 HUAWEI_PROJECT_ID（IAM 项目 ID），无法创建实例")
        if not (self.vpc_id and self.subnet_id):
            raise ProviderError("华为云缺少 HUAWEI_VPC_ID / HUAWEI_SUBNET_ID，无法创建实例")

        flavor_id = self._flavor_id(ws)
        image_ref = self._image_ref(ws.image)
        self._verify_ascend_digest(ws)

        password = secrets.token_urlsafe(12)
        payload: dict[str, Any] = {
            "server": {
                "name": f"academy-ws-{ws.id}-{ws.course_slug}"[:64],
                "imageRef": image_ref,
                "flavorRef": flavor_id,
                "vpcid": self.vpc_id,
                "nics": [{"subnet_id": self.subnet_id}],
                "security_groups": [{"id": self.security_group}],
                "publicip": {
                    "eip": {
                        "iptype": "5_bgp",
                        "bandwidth": {
                            "size": self.eip_bandwidth,
                            "sharetype": "PER",
                            "chargemode": "traffic",
                        },
                    }
                },
                "count": 1,
                "metadata": {"course_slug": ws.course_slug, "code_server_password": password},
                "user_data": self._user_data(password),
                "tags": [
                    {"key": "academy", "value": "workspace"},
                    {"key": "course", "value": ws.course_slug},
                ],
            }
        }
        resp = self._signed_request(
            "POST", f"{self.ecs_endpoint}/v1/{self.project_id}/cloudservers", body=payload
        )
        data = resp.json()
        server_id = (data.get("server") or {}).get("id") or ""
        if not server_id and data.get("job_id"):
            server_id = self._resolve_server_id(data["job_id"])
        if not server_id:
            raise ProviderError(f"华为云创建实例响应缺少 server.id/job_id：{str(data)[:200]}")

        ws.instance_id = server_id
        ws.access_token = password
        ws.region = self.region
        ws.last_error = ""
        self._build_started[ws.id] = time.time()

    def _resolve_server_id(self, job_id: str) -> str:
        deadline = time.time() + 90
        while time.time() < deadline:
            data = self._signed_request(
                "GET", f"{self.ecs_endpoint}/v1/{self.project_id}/jobs/{job_id}"
            ).json()
            status = data.get("status", "")
            if status == "FAIL":
                raise ProviderError(f"华为云创建实例任务失败：{str(data)[:240]}")
            if status == "SUCCESS":
                for sub in (data.get("entities", {}) or {}).get("sub_jobs", []) or []:
                    sid = (sub.get("entities") or {}).get("server_id")
                    if sid:
                        return sid
            time.sleep(3)
        raise ProviderError("华为云创建实例任务长时间未返回 server_id")

    def poll(self, ws: Workspace) -> bool:
        if not ws.instance_id:
            raise ProviderError("实例未创建（缺少 instance_id）")
        since = self._build_started.get(ws.id) or time.time()
        if time.time() - since > self.poll_max_seconds:
            raise ProviderError(
                f"华为云实例创建超时（>{self.poll_max_seconds // 60} 分钟），请到控制台检查并清理"
            )
        data = self._signed_request(
            "GET", f"{self.ecs_endpoint}/v1/{self.project_id}/cloudservers/{ws.instance_id}"
        ).json().get("server", {})
        status = data.get("status", "")
        if status in ("ERROR", "DELETED", "REBOOT"):
            fault = data.get("fault") or {}
            msg = fault.get("message", "") if isinstance(fault, dict) else ""
            raise ProviderError(f"华为云实例进入 {status}：{(msg or '查看控制台')[:300]}")
        if status != "ACTIVE":
            return False  # BUILD / SHUTOFF 等：继续等
        ip = self._public_ip(data)
        if not ip:
            return False  # 弹性 IP 尚未分配
        ws.access_url = f"http://{ip}:{self.code_port}"
        self._build_started.pop(ws.id, None)
        return True

    @staticmethod
    def _public_ip(server: dict[str, Any]) -> str:
        addresses = server.get("addresses") or {}
        for ports in addresses.values():
            if not isinstance(ports, list):
                continue
            for p in ports:
                if p.get("addr") and p.get("OS-EXT-IPS:type") == "floating":
                    return p["addr"]
        for ports in addresses.values():
            if not isinstance(ports, list):
                continue
            for p in ports:
                if p.get("version") == "4" and p.get("addr"):
                    return p["addr"]
        return ""

    def _user_data(self, password: str) -> str:
        script = (
            "#!/bin/bash\n"
            "set -e\n"
            f"echo '{password}' > /etc/academy-code-password\n"
            "touch /etc/academy-provisioned\n"
        )
        return base64.b64encode(script.encode()).decode()

    def stop(self, ws: Workspace) -> None:
        if not ws.instance_id:
            return
        self._signed_request(
            "POST", f"{self.ecs_endpoint}/v1/{self.project_id}/cloudservers/action",
            body={"os-stop": {"type": "SOFT"}},
        )

    def start(self, ws: Workspace) -> None:
        if not ws.instance_id:
            return
        self._signed_request(
            "POST", f"{self.ecs_endpoint}/v1/{self.project_id}/cloudservers/action",
            body={"os-start": {}},
        )

    def destroy(self, ws: Workspace) -> None:
        if not ws.instance_id:
            return
        delete_volume = os.environ.get("HUAWEI_DELETE_VOLUME", "1").strip().lower() in ("1", "true", "yes")
        self._signed_request(
            "POST", f"{self.ecs_endpoint}/v1/{self.project_id}/cloudservers/delete",
            body={
                "servers": [{"id": ws.instance_id}],
                "delete_publicip": True,
                "delete_volume": delete_volume,
            },
        )
        self._build_started.pop(ws.id, None)


def get_provider() -> BaseProvider:
    if PROVIDER == "huawei":
        p = HuaweiProvider()
        if not p.available():
            raise ProviderError(
                "WS_PROVIDER=huawei 但缺少 HUAWEI_ACCESS_KEY / HUAWEI_SECRET_KEY；"
                "配置后再启动，避免误用模拟驱动。"
            )
        return p
    if PROVIDER in ("tencent", "aliyun"):
        p = CloudProvider(PROVIDER)
        if p.available():
            return p
        raise ProviderError(f"WS_PROVIDER={PROVIDER} 但缺少对应云厂商密钥")
    return LocalProvider()


# ---------------------------------------------------------------------------
# Quota helpers
# ---------------------------------------------------------------------------


def course_plan(course_slug: str) -> dict[str, Any] | None:
    return COURSE_PLAN.get(course_slug)


def baseline_minutes(course_slug: str) -> int:
    plan = course_plan(course_slug)
    return plan["gpu_minutes"] if plan else 0


def topup_minutes(db: Session, user_id: int, course_slug: str) -> int:
    total = db.scalar(
        select(func.coalesce(func.sum(WorkspaceQuotaGrant.delta_minutes), 0)).where(
            WorkspaceQuotaGrant.user_id == user_id,
            WorkspaceQuotaGrant.course_slug == course_slug,
        )
    )
    return int(total or 0)


def effective_quota(db: Session, user_id: int, course_slug: str) -> int:
    return baseline_minutes(course_slug) + topup_minutes(db, user_id, course_slug)


def used_minutes(db: Session, user_id: int, course_slug: str) -> int:
    total = db.scalar(
        select(func.coalesce(func.sum(Workspace.used_minutes), 0)).where(
            Workspace.user_id == user_id, Workspace.course_slug == course_slug
        )
    )
    return int(total or 0)


def remaining_minutes(db: Session, user_id: int, course_slug: str) -> int:
    plan = course_plan(course_slug)
    if not plan or plan["gpu_minutes"] == 0:
        return 0  # CPU course: unlimited free CPU, no GPU accounting
    return max(0, effective_quota(db, user_id, course_slug) - used_minutes(db, user_id, course_slug))


# ---------------------------------------------------------------------------
# Capacity
# ---------------------------------------------------------------------------


def pool_limit(db: Session, vendor: str) -> int:
    if vendor == "cpu":
        return 0  # CPU sandboxes are free and always available
    row = db.get(WorkspacePool, vendor)
    return row.running_limit if row else DEFAULT_POOL_LIMITS.get(vendor, 0)


def _running_count(db: Session, vendor: str) -> int:
    return int(
        db.scalar(
            select(func.count(Workspace.id)).where(
                Workspace.vendor == VendorKind(vendor),
                Workspace.status.in_([WsStatus.RUNNING, WsStatus.STARTING]),
            )
        )
        or 0
    )


def capacity_available(db: Session, vendor: str) -> bool:
    if vendor == "cpu":
        return True
    # For GPU pools limit == 0 means "no capacity" (scale to 0 -> queue).
    return _running_count(db, vendor) < pool_limit(db, vendor)


def queue_position(db: Session, ws: Workspace) -> int:
    """1-based position among queued workspaces of the same vendor."""
    earlier = db.scalar(
        select(func.count(Workspace.id)).where(
            Workspace.vendor == ws.vendor,
            Workspace.status == WsStatus.QUEUED,
            Workspace.id < ws.id,
        )
    )
    return int(earlier or 0) + 1


def estimate_queue_wait(db: Session, ws: Workspace) -> int | None:
    """排队预计等待分钟数（仅供学员参考，按需实例释放时刻不可精确预测）。

    算法：按同厂商近期已结束会话的平均时长（分钟），均摊到当前可用槽位：
    eta ≈ 名次 × 平均会话时长 / 槽位数。没有历史数据时按 30 分钟/槽位兜底。
    """
    if ws.status != WsStatus.QUEUED:
        return None
    pos = queue_position(db, ws)
    limit = max(1, pool_limit(db, ws.vendor.value))
    rows = db.execute(
        select(Workspace.started_at, Workspace.paused_at, Workspace.recycled_at)
        .where(
            Workspace.vendor == ws.vendor,
            Workspace.status.in_([WsStatus.PAUSED, WsStatus.STOPPED, WsStatus.RECYCLED]),
            Workspace.started_at.is_not(None),
        )
        .order_by(Workspace.id.desc())
        .limit(30)
    ).all()
    durations: list[float] = []
    for started, paused, recycled in rows:
        end = paused or recycled
        if started and end and end > started:
            durations.append((end - started).total_seconds() / 60)
    avg = sum(durations) / len(durations) if durations else 30.0
    return max(1, int(round(pos * avg / limit)))


# ---------------------------------------------------------------------------
# Billing / ledger
# ---------------------------------------------------------------------------


def _bucket(now: datetime) -> str:
    return now.strftime("%Y-%m-%d")


def bill_minutes(db: Session, ws: Workspace, minutes: int = 1) -> None:
    flavor = FLAVORS.get(ws.flavor)
    rate = flavor["price_per_min"] if flavor else 0
    cost = rate * minutes
    now = datetime.utcnow()
    ws.used_minutes += minutes
    ws.cost_cents += cost
    # 注意：这里绝不能刷新 last_heartbeat_at——心跳只代表「学员真实活动」。
    # 旧实现每次计费都写心跳，导致 tick 里「闲置 15 分钟自动挂起」的条件永远
    # 不成立，GPU 空转无限烧钱。心跳只由 /heartbeat（前端活动）更新。
    db.add(
        WorkspaceLedger(
            workspace_id=ws.id,
            user_id=ws.user_id,
            course_slug=ws.course_slug,
            kind="gpu" if ws.vendor != VendorKind.CPU else "cpu",
            vendor=ws.vendor,
            minutes=minutes,
            cost_cents=cost,
            bucket_date=_bucket(now),
        )
    )
    db.flush()


def record_start(db: Session, ws: Workspace, ok: bool) -> None:
    now = datetime.utcnow()
    ws.start_count += 1
    if not ok:
        ws.start_failed += 1
    db.add(
        WorkspaceLedger(
            workspace_id=ws.id,
            user_id=ws.user_id,
            course_slug=ws.course_slug,
            kind="start",
            vendor=ws.vendor,
            minutes=0,
            cost_cents=0,
            bucket_date=_bucket(now),
        )
    )
    db.flush()


# ---------------------------------------------------------------------------
# Workspace lifecycle
# ---------------------------------------------------------------------------


def existing_active(db: Session, user_id: int, course_slug: str) -> Workspace | None:
    return db.scalars(
        select(Workspace).where(
            Workspace.user_id == user_id,
            Workspace.course_slug == course_slug,
            Workspace.status.in_(
                [
                    WsStatus.QUEUED,
                    WsStatus.STARTING,
                    WsStatus.RUNNING,
                    WsStatus.PAUSED,
                    WsStatus.ERROR,
                ]
            ),
        )
    ).one_or_none()


def start_workspace(
    db: Session,
    user: User,
    course_slug: str,
    flavor: str | None = None,
    title: str = "",
) -> Workspace:
    plan = course_plan(course_slug)
    if not plan or not plan.get("flavor"):
        raise ValueError("该课程暂未开放实战环境，开班说明会在课程页更新")
    flavor = flavor or plan["flavor"]
    if flavor not in FLAVORS:
        raise ValueError("未知的环境档位")
    if plan["gpu_minutes"] == 0 and flavor not in ("a1.cpu.small", "a1.cpu.medium"):
        raise ValueError("该课程仅提供免费 CPU 沙箱")

    ws = existing_active(db, user.id, course_slug)
    if ws is not None:
        return ws

    kind = FLAVORS[flavor]["vendor"]
    if kind != VendorKind.CPU and remaining_minutes(db, user.id, course_slug) <= 0:
        raise ValueError(
            "本课 GPU 额度已用完（含赠送与加购）。可在后台查看花费看板，或联系课程管理员加购额度。"
        )

    # GPU sandboxes are part of the purchased course (生产规则：买课才送额度).
    if kind != VendorKind.CPU:
        from app.models import Course
        from app.services.entitlements import has_access

        db_course = db.scalars(select(Course).where(Course.slug == course_slug)).one_or_none()
        if db_course is not None and db_course.price_cents > 0:
            if not has_access(db, user.id, db_course.id):
                raise ValueError("该课程的 GPU 实战环境随课程购买开通；请先购买课程")

    ws = Workspace(
        user_id=user.id,
        course_slug=course_slug,
        title=title or f"{plan['title']} · 实战环境",
        flavor=flavor,
        vendor=kind,
        image=plan["image"],
        granted_minutes=effective_quota(db, user.id, course_slug),
    )
    db.add(ws)
    db.flush()

    queued_count = int(
        db.scalar(
            select(func.count(Workspace.id)).where(Workspace.status == WsStatus.QUEUED)
        )
        or 0
    )
    if queued_count >= MAX_QUEUED:
        ws.status = WsStatus.ERROR
        ws.last_error = "当前排队人数过多，请稍后再试或联系管理员扩容"
        db.flush()
        return ws

    if capacity_available(db, kind.value):
        _provision(db, ws)
    else:
        ws.status = WsStatus.QUEUED
        ws.last_error = ""
        db.flush()
    return ws


def _provision(db: Session, ws: Workspace) -> None:
    ws.status = WsStatus.STARTING
    ws.last_error = ""
    db.flush()
    provider = get_provider()
    ws.provider = provider.name
    try:
        provider.provision(ws)
    except Exception as exc:  # provider failure -> ERROR, counted in success-rate
        ws.status = WsStatus.ERROR
        ws.last_error = str(exc)[:480]
        record_start(db, ws, False)
        db.flush()
        return
    if getattr(provider, "async_provision", False):
        # 云上实例创建中：保持 STARTING，由 scheduler 的 poll_pending 轮询推进到 RUNNING。
        db.flush()
        return
    ws.status = WsStatus.RUNNING
    ws.started_at = ws.started_at or datetime.utcnow()
    ws.last_heartbeat_at = datetime.utcnow()
    ws.paused_at = None
    record_start(db, ws, True)
    db.flush()


def promote_queue(db: Session) -> int:
    """Start queued workspaces as capacity frees up. Returns promoted count."""
    promoted = 0
    for vendor in ("nvidia", "ascend", "cpu"):
        while capacity_available(db, vendor):
            ws = db.scalars(
                select(Workspace)
                .where(Workspace.vendor == VendorKind(vendor), Workspace.status == WsStatus.QUEUED)
                .order_by(Workspace.id.asc())
                .limit(1)  # 必须 limit(1)：排队 ≥2 时 one_or_none() 会抛 MultipleResultsFound
            ).first()
            if ws is None:
                break
            _provision(db, ws)
            promoted += 1
    return promoted


def poll_pending(db: Session) -> dict[str, int]:
    """推进 STARTING 工作区：云上实例就绪后置 RUNNING 并开始计费。

    - provider.poll() 返回 True  -> RUNNING + record_start(ok)
    - 抛 ProviderError         -> ERROR + record_start(fail)（计入启动失败率）
    - 返回 False                -> 保持 STARTING，下个 tick 再查
    """
    try:
        provider = get_provider()
    except ProviderError:
        return {"ready": 0, "failed": 0}
    if not getattr(provider, "async_provision", False):
        return {"ready": 0, "failed": 0}
    ready = failed = 0
    for ws in db.scalars(select(Workspace).where(Workspace.status == WsStatus.STARTING)).all():
        try:
            if not provider.poll(ws):
                continue
            ws.status = WsStatus.RUNNING
            ws.started_at = ws.started_at or datetime.utcnow()
            ws.last_heartbeat_at = datetime.utcnow()
            ws.paused_at = None
            record_start(db, ws, True)
            ready += 1
        except Exception as exc:
            ws.status = WsStatus.ERROR
            ws.last_error = str(exc)[:480]
            record_start(db, ws, False)
            failed += 1
    db.flush()
    return {"ready": ready, "failed": failed}


def pause_workspace(db: Session, ws: Workspace, reason: str = "") -> None:
    if ws.status not in (WsStatus.RUNNING, WsStatus.STARTING):
        return
    try:
        get_provider().stop(ws)
    except Exception as exc:
        ws.last_error = str(exc)[:480]
    ws.status = WsStatus.PAUSED
    ws.paused_at = datetime.utcnow()
    db.flush()


def resume_workspace(db: Session, ws: Workspace) -> None:
    if ws.status != WsStatus.PAUSED:
        return
    if capacity_available(db, ws.vendor.value):
        try:
            get_provider().start(ws)
        except Exception as exc:
            ws.status = WsStatus.ERROR
            ws.last_error = str(exc)[:480]
            db.flush()
            return
        ws.status = WsStatus.RUNNING
        ws.started_at = datetime.utcnow()
        ws.last_heartbeat_at = datetime.utcnow()
        ws.paused_at = None
        db.flush()
    else:
        ws.status = WsStatus.QUEUED
        ws.last_error = ""
        db.flush()


def stop_workspace(db: Session, ws: Workspace) -> None:
    try:
        get_provider().stop(ws)
    except Exception as exc:
        ws.last_error = str(exc)[:480]
    ws.status = WsStatus.STOPPED
    ws.paused_at = datetime.utcnow()
    db.flush()


def reset_workspace(db: Session, ws: Workspace) -> None:
    """Destroy and re-provision from the course image (数据卷保留策略随镜像说明)."""
    try:
        get_provider().destroy(ws)
    except Exception as exc:
        ws.last_error = str(exc)[:480]
    ws.status = WsStatus.STOPPED
    db.flush()
    if capacity_available(db, ws.vendor.value):
        _provision(db, ws)
    else:
        ws.status = WsStatus.QUEUED
        db.flush()


def recycle_workspace(db: Session, ws: Workspace) -> None:
    try:
        get_provider().destroy(ws)
    except Exception as exc:
        ws.last_error = str(exc)[:480]
    ws.status = WsStatus.RECYCLED
    ws.recycled_at = datetime.utcnow()
    db.flush()


# ---------------------------------------------------------------------------
# Alerts
# ---------------------------------------------------------------------------


def _default_rules(db: Session) -> None:
    # 预算封顶阈值可用环境变量覆盖（单位：分）：
    #   WS_ALERT_USER_DAY_CENTS / WS_ALERT_WORKSPACE_CENTS / WS_ALERT_TOTAL_DAY_CENTS
    # 已存在的库不会自动改阈值——后台「成本告警」页可直接调（新库才走这里）。
    if db.query(CostAlertRule).count() == 0:
        db.add_all(
            [
                CostAlertRule(name="学员单日花费上限", scope="user_day",
                              threshold_cents=_env_int("WS_ALERT_USER_DAY_CENTS", 2000),
                              notify_channel="console"),
                CostAlertRule(name="单个工作区花费上限", scope="workspace",
                              threshold_cents=_env_int("WS_ALERT_WORKSPACE_CENTS", 1000),
                              notify_channel="console"),
                CostAlertRule(name="平台单日总花费告警", scope="total_day",
                              threshold_cents=_env_int("WS_ALERT_TOTAL_DAY_CENTS", 10000),
                              notify_channel="console"),
            ]
        )
        db.flush()


def check_alerts(db: Session, now: datetime) -> list[CostAlertEvent]:
    today = now.strftime("%Y-%m-%d")
    created: list[CostAlertEvent] = []

    for rule in db.scalars(select(CostAlertRule).where(CostAlertRule.enabled.is_(True))):
        if rule.scope == "user_day":
            rows = db.execute(
                select(
                    WorkspaceLedger.user_id,
                    func.sum(WorkspaceLedger.cost_cents),
                )
                .where(
                    WorkspaceLedger.bucket_date == today,
                    WorkspaceLedger.cost_cents > 0,
                )
                .group_by(WorkspaceLedger.user_id)
            ).all()
            for user_id, total in rows:
                if total >= rule.threshold_cents and not _already_fired(
                    db, rule.id, user_id, today
                ):
                    created.append(
                        _fire(
                            db,
                            rule,
                            user_id=user_id,
                            amount_cents=int(total),
                            message=f"学员 #{user_id} 今日 GPU 花费 ¥{total / 100:.2f} 超过告警线 ¥{rule.threshold_cents / 100:.2f}",
                        )
                    )
        elif rule.scope == "workspace":
            rows = db.execute(
                select(
                    Workspace.id,
                    Workspace.cost_cents,
                    Workspace.user_id,
                ).where(Workspace.cost_cents > 0)
            ).all()
            for ws_id, total, user_id in rows:
                if total >= rule.threshold_cents and not _already_fired(db, rule.id, user_id, today, ws_id):
                    created.append(
                        _fire(
                            db,
                            rule,
                            user_id=user_id,
                            workspace_id=ws_id,
                            amount_cents=int(total),
                            message=f"工作区 #{ws_id} 累计花费 ¥{total / 100:.2f} 超过告警线 ¥{rule.threshold_cents / 100:.2f}",
                        )
                    )
        elif rule.scope == "total_day":
            total = int(
                db.scalar(
                    select(func.coalesce(func.sum(WorkspaceLedger.cost_cents), 0)).where(
                        WorkspaceLedger.bucket_date == today,
                        WorkspaceLedger.cost_cents > 0,
                    )
                )
                or 0
            )
            if total >= rule.threshold_cents and not _already_fired(db, rule.id, None, today):
                created.append(
                    _fire(
                        db,
                        rule,
                        amount_cents=total,
                        message=f"今日平台 GPU 总花费 ¥{total / 100:.2f} 超过告警线 ¥{rule.threshold_cents / 100:.2f}",
                    )
                )
    return created


def _already_fired(db: Session, rule_id: int, user_id: int | None, day: str, ws_id: int | None = None) -> bool:
    return (
        db.query(CostAlertEvent)
        .filter(
            CostAlertEvent.rule_id == rule_id,
            CostAlertEvent.user_id == user_id,
            CostAlertEvent.workspace_id == ws_id,
            CostAlertEvent.triggered_at >= datetime.utcnow() - timedelta(hours=24),
        )
        .count()
        > 0
    )


def _fire(db: Session, rule: CostAlertRule, **kw: Any) -> CostAlertEvent:
    event = CostAlertEvent(rule_id=rule.id, **kw)
    db.add(event)
    db.flush()
    return event


# ---------------------------------------------------------------------------
# Scheduler tick: billing + idle suspend + recycle + queue + alerts
# ---------------------------------------------------------------------------


def seed_pools(db: Session) -> None:
    for vendor, limit in DEFAULT_POOL_LIMITS.items():
        if db.get(WorkspacePool, vendor) is None:
            db.add(WorkspacePool(vendor=vendor, running_limit=limit))
    db.flush()


def reclaim_orphans(db: Session) -> int:
    """清理云上「孤儿实例」（运营加固，P2）。

    两类场景：
    1) RECYCLED 但实例仍在：销毁调用曾失败会泄漏云实例，这里再补一次幂等删除；
    2) RUNNING 但实例已被外部删除：立即标记 ERROR 停止计费（GPU 空转源头之一）。
    local 模拟驱动没有真实实例，直接跳过；云适配器未配置时返回 0。
    """
    try:
        provider = get_provider()
    except ProviderError:
        return 0
    if provider.name == "local":
        return 0
    cleaned = 0
    # 1) 回收后可能残留的实例
    for ws in db.scalars(
        select(Workspace).where(
            Workspace.status == WsStatus.RECYCLED,
            Workspace.instance_id != "",
        )
    ).all():
        try:
            provider.destroy(ws)  # 幂等：实例已删则忽略
            cleaned += 1
        except Exception:  # noqa: BLE001 - 下轮重试
            continue
    # 2) RUNNING 但实例已不存在 -> 停止计费（STARTING 已由 poll_pending 处理）
    for ws in db.scalars(
        select(Workspace).where(Workspace.status == WsStatus.RUNNING)
    ).all():
        try:
            provider.poll(ws)
        except ProviderError:
            ws.status = WsStatus.ERROR
            ws.last_error = "实例已被外部清理或不存在，已停止计费（自动检测）"
            cleaned += 1
    db.flush()
    return cleaned


def scheduler_owner() -> str:
    return f"{socket.gethostname()}:{os.getpid()}"


def _acquire_scheduler_lease(db: Session, now: datetime) -> bool:
    """抢占/续租调度器单例租约；返 False 表示别的进程正在跑调度。

    防止多 worker/多容器各自起调度线程导致 N 倍计费。单 worker 场景永远成功。
    """
    owner = scheduler_owner()
    row = db.get(SchedulerLease, 1)
    if row is None:
        db.add(SchedulerLease(id=1, owner=owner, expires_at=now + timedelta(seconds=SCHEDULER_LEASE_SECONDS)))
        db.flush()
        return True
    if row.expires_at and row.expires_at > now and row.owner not in ("", owner):
        return False
    row.owner = owner
    row.expires_at = now + timedelta(seconds=SCHEDULER_LEASE_SECONDS)
    db.flush()
    return True


def tick(db: Session, now: datetime | None = None) -> dict[str, Any]:
    now = now or datetime.utcnow()
    if not _acquire_scheduler_lease(db, now):
        db.rollback()
        return {
            "skipped": "scheduler_lease_held",
            "poll_ready": 0,
            "poll_failed": 0,
            "promoted": 0,
            "billed_minutes": 0,
            "auto_paused": 0,
            "recycled": 0,
            "orphans_cleaned": 0,
            "alerts": 0,
        }
    seed_pools(db)
    _default_rules(db)

    polled = poll_pending(db)
    promoted = promote_queue(db)

    billable = db.scalars(
        select(Workspace).where(Workspace.status == WsStatus.RUNNING)
    ).all()
    billed = 0
    auto_paused = 0
    for ws in billable:
        try:
            # cost accrual: one minute per tick while RUNNING
            bill_minutes(db, ws, 1)
            billed += 1
            # quota enforcement: 用实时额度（管理员中途加购立即生效）
            if ws.vendor != VendorKind.CPU:
                used = used_minutes(db, ws.user_id, ws.course_slug)
                if used >= effective_quota(db, ws.user_id, ws.course_slug):
                    pause_workspace(db, ws)
                    auto_paused += 1
                    continue
            # idle suspension（心跳只由学员真实活动更新，见 bill_minutes 注释）
            # 回退链 last_heartbeat_at -> started_at -> created_at：
            # 老数据可能没有心跳记录，若只判断「hb 存在」，此类实例将永不被闲置挂起，
            # GPU 无限空转计费。只要有启动/创建时间即可判定闲置。
            hb = ws.last_heartbeat_at or ws.started_at or ws.created_at
            if hb and (now - hb).total_seconds() > IDLE_TIMEOUT_MINUTES * 60:
                pause_workspace(db, ws)
                auto_paused += 1
        except Exception as exc:  # noqa: BLE001 - 单个工作区异常不拖垮整轮 tick
            print(f"[ws-tick] workspace {ws.id} 计费/回收处理失败：{exc}", flush=True)

    recycled = 0
    if now.hour == RECYCLE_HOUR and now.minute < TICK_SECONDS // 60 + 1:
        stale = db.scalars(
            select(Workspace).where(
                Workspace.status.in_([WsStatus.RUNNING, WsStatus.PAUSED, WsStatus.STARTING])
            )
        ).all()
        for ws in stale:
            recycle_workspace(db, ws)
            recycled += 1

    # 云上孤儿实例对账（低频）：回收残留实例 + 外部死亡实例停止计费
    orphan_cleaned = 0
    if getattr(tick, "_seq", 0) % max(1, ORPHAN_SWEEP_TICKS) == 0:
        try:
            orphan_cleaned = reclaim_orphans(db)
        except Exception as exc:  # noqa: BLE001 - 对账失败不影响计费主流程
            print(f"[ws-tick] 孤儿实例对账失败：{exc}", flush=True)
    tick._seq = getattr(tick, "_seq", 0) + 1

    events = check_alerts(db, now)
    db.commit()
    return {
        "poll_ready": polled["ready"],
        "poll_failed": polled["failed"],
        "promoted": promoted,
        "billed_minutes": billed,
        "auto_paused": auto_paused,
        "recycled": recycled,
        "orphans_cleaned": orphan_cleaned,
        "alerts": len(events),
    }


def run_scheduler() -> None:
    from app.database import SessionLocal

    while True:
        try:
            with SessionLocal() as db:
                tick(db)
        except Exception as exc:  # noqa: BLE001 - keep the loop alive
            print(f"[ws-scheduler] tick error: {exc}", flush=True)
        time.sleep(TICK_SECONDS)


_scheduler_thread: threading.Thread | None = None


def start_scheduler() -> None:
    global _scheduler_thread
    if _scheduler_thread is not None and _scheduler_thread.is_alive():
        return
    _scheduler_thread = threading.Thread(target=run_scheduler, daemon=True, name="ws-scheduler")
    _scheduler_thread.start()
