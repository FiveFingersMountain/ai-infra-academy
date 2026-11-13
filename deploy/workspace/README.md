# 实战环境 · 阶段 1 部署样例（CPU 沙箱单机）

> 完整平台文档见 `docs/practical-environment-platform.md`。本目录是「学员环境本体」的
> 最小可跑样例：**code-server + 课程镜像**，对应平台后台里的 CPU 沙箱档（免费）。
>
> **生产上线**（全栈 + HTTPS + 华为云昇腾）看两处：
> - 云上资源准备：`docs/huawei-onboarding.md`（AK/SK、VPC/子网、镜像导入、规格映射、Checklist）
> - 服务器部署：`deploy/prod/README.md`（Caddy HTTPS + compose + 备份/恢复）
> - 只读联调脚本：本目录 `huawei_smoke.py`（验签名/权限，不创建资源）

## 前置

- Docker Engine / Docker Desktop（Compose v2）
- 一次性预烘焙课程镜像（权重、数据、依赖全打进，学员零下载）：

```bash
docker build -f Dockerfile.cpu -t academy/cpu:u2 .
```

## 起一个学员环境

```bash
docker compose -f docker-compose.workspace.yml up -d
# code-server: http://localhost:8080  登录密码见 .env 的 CODE_SERVER_PASSWORD
# 文件入口：/home/coder/workspace 挂载到宿主 ./workspace-<学员>
```

## 与平台后台的关系

- 后台当前默认 `WS_PROVIDER=local`（模拟驱动）：学员端「启动环境」即创建一条 workspace 记录，
  计费/额度/回收/队列/看板全部真实生效，实例本体可用本 compose 手动拉起做演示；
- **生产默认华为云（昇腾优先）**：`WS_PROVIDER=huawei` + AK/SK + 项目/网络变量，
  `HuaweiProvider` 按量创建 ECS GPU/NPU 实例并异步轮询到就绪（详见
  `docs/practical-environment-platform.md` 第九·补节）。
- 首次联调先跑只读冒烟（不创建资源），确认签名/权限后再开班：

```powershell
$env:HUAWEI_ACCESS_KEY="..."
$env:HUAWEI_SECRET_KEY="..."
$env:HUAWEI_PROJECT_ID="..."
$env:HUAWEI_REGION="cn-north-4"
python deploy/workspace/huawei_smoke.py
```

- 预烘焙镜像是创建实例的前提：镜像导入华为云后，把镜像 UUID 配到
  `HUAWEI_IMAGE_<镜像TAG>`；档位规格配到 `HUAWEI_FLAVOR_<档位>`（昇腾选 910B NPU 规格）；
  昇腾镜像还需配置 `HUAWEI_ASCEND_IMAGE_DIGEST`（参照 p1 昇腾 runbook）做版本校验。

## 镜像构建要点（生产预烘焙）

| 镜像 | 内容 | 大小参考 |
|---|---|---|
| academy/cpu:u2 | Ubuntu 22.04 + code-server + Python 3.11 + Node 20 + Docker CLI + git + jq | ~3 GB |
| academy/rag:docpilot-v1 | docpilot 教学仓库预置 + uv + 向量库（可选 CPU） | ~4 GB |
| academy/infer:vllm-7b-q4 | vLLM + Qwen2.5-7B-Instruct-GPTQ-Int4（权重离线包） | ~12 GB |
| academy/infer:ascend-910b | MindIE / vLLM-Ascend + 昇腾驱动/固件（参照 p1 昇腾 runbook 的 image digest 校验） | ~14 GB |
| academy/train:torch-lora | PyTorch 2.x + peft + deepspeed + 1B base（LoRA 教学） | ~8 GB |
| academy/platform:k8s-lab | k3s + kubectl + helm（p3 平台课共享小集群演示） | ~5 GB |
