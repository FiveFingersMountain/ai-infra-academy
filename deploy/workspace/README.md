# 实战环境 · 阶段 1 部署样例（CPU 沙箱单机）

> 完整平台文档见 `docs/practical-environment-platform.md`。本目录是「学员环境本体」的
> 最小可跑样例：**code-server + 课程镜像**，对应平台后台里的 CPU 沙箱档（免费）。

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
- 接真实云：`WS_PROVIDER=tencent|huawei|aliyun` + 密钥，云 API 按 `BaseProvider.provision()`
  契约创建等价容器/实例（code-server + 端口映射），并回写 `access_url`。

## 镜像构建要点（生产预烘焙）

| 镜像 | 内容 | 大小参考 |
|---|---|---|
| academy/cpu:u2 | Ubuntu 22.04 + code-server + Python 3.11 + Node 20 + Docker CLI + git + jq | ~3 GB |
| academy/rag:docpilot-v1 | docpilot 教学仓库预置 + uv + 向量库（可选 CPU） | ~4 GB |
| academy/infer:vllm-7b-q4 | vLLM + Qwen2.5-7B-Instruct-GPTQ-Int4（权重离线包） | ~12 GB |
| academy/infer:ascend-910b | MindIE / vLLM-Ascend + 昇腾驱动/固件（参照 p1 昇腾 runbook 的 image digest 校验） | ~14 GB |
| academy/train:torch-lora | PyTorch 2.x + peft + deepspeed + 1B base（LoRA 教学） | ~8 GB |
| academy/platform:k8s-lab | k3s + kubectl + helm（p3 平台课共享小集群演示） | ~5 GB |
