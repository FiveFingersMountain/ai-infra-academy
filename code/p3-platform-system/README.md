# GPU 算力平台与调度 · 代码包

billing.py / tco.py 成本工具、dcgm-exporter / 告警 / 多租户 K8s 清单。billing.py 配内置样例 pods.json 可立即运行；其余按 README 在平台环境验证。

## 一键运行

需要 Python 3.11+（标准库为主）。在本目录执行：

```bash
python run_all.py
```

Windows 可在 PowerShell 执行 `./run.ps1`，macOS/Linux 可执行 `sh run.sh`（等价调用 run_all.py）。

## 本次会自动运行（CPU 可跑）

- `python scripts/billing.py --file scripts/pods.json --price 12` — 按 namespace 估算卡小时与金额（样例数据）
- `python scripts/tco.py --gpus 32 --gpu_price 120000` — 自建 vs 云租 3 年 TCO（无需 GPU）

## 通用起步实验 labs/

六个 CPU 实验覆盖检索评测、显存预算、成本核算、RL 数据流模拟、检索问答服务与全量单测。

`qa_service.py` 是长驻进程（`python labs/qa_service.py --port 8000`），另开终端访问 `http://localhost:8000/healthz` 与 `/ask?q=GPU&tenant=a`。


## 参考资料（可在课程代码页点击）

- [DCGM 官方文档](https://docs.nvidia.com/datacenter/dcgm/latest/user-guide/index.html)
- [NVIDIA GPU Operator](https://docs.nvidia.com/datacenter/cloud-native/gpu-operator/latest/)
- [Kubernetes 官方文档](https://kubernetes.io/zh-cn/docs/)
- [Kubernetes 资源配额](https://kubernetes.io/zh-cn/docs/concepts/policy/resource-quotas/)
- [NCCL User Guide](https://docs.nvidia.com/deeplearning/nccl/user-guide/docs/)

## 合规说明

脚本用于教学复现与工程练习，不构成性能保证；GPU 实验结果需在锁定的驱动、框架、模型与硬件环境中验证。不要提交真实账号、密钥或客户敏感数据。
