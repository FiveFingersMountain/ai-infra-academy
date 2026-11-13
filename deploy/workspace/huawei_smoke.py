#!/usr/bin/env python
"""华为云只读联调冒烟：验证 AK/SK 签名、项目权限、区域是否一致（不创建任何资源）。

用法（Windows PowerShell 示例）：
    $env:HUAWEI_ACCESS_KEY="..."
    $env:HUAWEI_SECRET_KEY="..."
    $env:HUAWEI_PROJECT_ID="..."
    $env:HUAWEI_REGION="cn-north-4"
    python deploy/workspace/huawei_smoke.py

可选：
    $env:HUAWEI_SERVER_ID="xxx"   # 额外查询指定实例状态与公网 IP

退出码：0 = 通过；1 = 失败（看输出里的 401/403 与提示）。
"""

import os
import sys
from pathlib import Path

SERVER_DIR = Path(__file__).resolve().parents[2] / "server"
sys.path.insert(0, str(SERVER_DIR))

from app.services.workspaces import HuaweiProvider, ProviderError  # noqa: E402


def main() -> int:
    print("== 华为云只读冒烟（不创建资源）==")
    missing = [
        k
        for k in ("HUAWEI_ACCESS_KEY", "HUAWEI_SECRET_KEY", "HUAWEI_PROJECT_ID")
        if not os.environ.get(k, "").strip()
    ]
    for k in ("HUAWEI_ACCESS_KEY", "HUAWEI_SECRET_KEY", "HUAWEI_PROJECT_ID", "HUAWEI_REGION"):
        print(f"  {k}: {'set' if os.environ.get(k, '').strip() else '(empty)'}")
    if missing:
        print(f"\n缺少必填环境变量：{', '.join(missing)}")
        return 1

    p = HuaweiProvider()
    if not p.available():
        print("\nAK/SK 不完整，退出。")
        return 1
    print(f"\nregion={p.region}  endpoint={p.ecs_endpoint}")
    print(f"project_id={p.project_id}")

    url = f"{p.ecs_endpoint}/v1/{p.project_id}/cloudservers/detail?limit=1"
    try:
        resp = p._signed_request("GET", url)
    except ProviderError as exc:
        print(f"\nFAIL: {exc}")
        print(
            "提示：401/403 通常是签名或权限问题——确认 AK/SK、project_id、region 匹配，"
            "且该 IAM 用户有 ECS 只读权限。"
        )
        return 1
    except Exception as exc:  # 网络/DNS/证书等
        print(f"\nFAIL(网络): {type(exc).__name__}: {exc}")
        return 1

    servers = resp.json().get("servers", [])
    print(f"\nOK: GET cloudservers/detail -> 200，返回 {len(servers)} 条（limit=1）")
    print("签名与账号权限验证通过。")

    sid = os.environ.get("HUAWEI_SERVER_ID", "").strip()
    if sid:
        try:
            sd = (
                p._signed_request(
                    "GET", f"{p.ecs_endpoint}/v1/{p.project_id}/cloudservers/{sid}"
                )
                .json()
                .get("server", {})
            )
            print(f"实例 {sid}: status={sd.get('status')} public_ip={p._public_ip(sd) or '-'}")
        except ProviderError as exc:
            print(f"查询实例 {sid} 失败：{exc}")

    print(
        "\n下一步：在控制台确认账号可用规格后配置 HUAWEI_FLAVOR_*（档位→flavor）、"
        "HUAWEI_IMAGE_*（镜像 tag→UUID）、HUAWEI_ASCEND_IMAGE_DIGEST（昇腾镜像 digest），"
        "再在后台「开班管理」一键开班。"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
