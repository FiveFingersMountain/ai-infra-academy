#!/usr/bin/env python
"""华为云只读资源盘点：列出账号内 ECS flavor（规格）与私有镜像（UUID），
方便把真实规格/镜像 ID 抄进 .env 的 HUAWEI_FLAVOR_* / HUAWEI_IMAGE_*。不创建任何资源。

用法：
    $env:HUAWEI_ACCESS_KEY="..."; $env:HUAWEI_SECRET_KEY="..."; $env:HUAWEI_PROJECT_ID="..."
    $env:HUAWEI_REGION="cn-north-4"
    python deploy/huawei/list_resources.py [--flavors] [--images]
"""

import os
import sys
from pathlib import Path

SERVER_DIR = Path(__file__).resolve().parents[2] / "server"
sys.path.insert(0, str(SERVER_DIR))

from app.services.workspaces import HuaweiProvider, ProviderError  # noqa: E402


def _pick(args: list[str], name: str) -> bool:
    return name in args or "--all" in args or len(args) == 0


def list_flavors(p: HuaweiProvider) -> int:
    url = f"{p.ecs_endpoint}/v1/{p.project_id}/cloudservers/flavors?limit=200"
    try:
        data = p._signed_request("GET", url).json()
    except ProviderError as exc:
        print(f"[flavors] FAIL: {exc}")
        return 1
    flavors = data.get("flavors", [])
    print(f"\n== ECS flavors（{len(flavors)} 条）==")
    print(f"{'flavor ID':<28} {'name':<28} {'vCPU':>4} {'RAM(MB)':>8}")
    for f in sorted(flavors, key=lambda x: (x.get("ram", 0), x.get("vcpus", 0))):
        print(f"{f.get('id',''):<28} {str(f.get('name',''))[:28]:<28} {f.get('vcpus',''):>4} {f.get('ram',''):>8}")
    print("提示：昇腾 NPU 规格一般在名称里带 ascend/910；GPU 带 g6/p2s/pi2 等。")
    return 0


def list_images(p: HuaweiProvider) -> int:
    url = f"{p.ecs_endpoint}/v1/{p.project_id}/cloudimages?limit=200"
    try:
        data = p._signed_request("GET", url).json()
    except ProviderError as exc:
        print(f"[images] FAIL: {exc}")
        print("提示：镜像列表也可在控制台「镜像服务」查看；按名称找课程预烘焙镜像，ID 即 UUID。")
        return 1
    images = data.get("images", [])
    print(f"\n== 私有镜像（{len(images)} 条）==")
    for img in sorted(images, key=lambda x: str(x.get("name", ""))):
        print(f"{img.get('id',''):<40} {img.get('name',''):<36} status={img.get('status')}")
    print("提示：把课程镜像 ID 填到 .env 的 HUAWEI_IMAGE_<TAG>（如 HUAWEI_IMAGE_ACADEMY_INFER_ASCEND_910B）。")
    return 0


def main() -> int:
    args = sys.argv[1:]
    missing = [
        k
        for k in ("HUAWEI_ACCESS_KEY", "HUAWEI_SECRET_KEY", "HUAWEI_PROJECT_ID")
        if not os.environ.get(k, "").strip()
    ]
    if missing:
        print(f"缺少必填环境变量：{', '.join(missing)}")
        return 1
    p = HuaweiProvider()
    if not p.available():
        print("AK/SK 不完整。")
        return 1
    code = 0
    if _pick(args, "--flavors"):
        code |= list_flavors(p)
    if _pick(args, "--images"):
        code |= list_images(p)
    return code


if __name__ == "__main__":
    sys.exit(main())
