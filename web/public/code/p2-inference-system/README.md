# 生产级推理系统设计 · 代码包

月度账单估算、Deployment/PDB 清单、网关限流与压测相关脚本。CPU 可直接跑 cost_model.py；K8s 与多卡部分按 README 在对应环境验证。

## 一键运行

需要 Python 3.11+（标准库为主）。在本目录执行：

```bash
python run_all.py
```

Windows 可在 PowerShell 执行 `./run.ps1`，macOS/Linux 可执行 `sh run.sh`（等价调用 run_all.py）。

## 本次会自动运行（CPU 可跑）

- `python scripts/cost_model.py --gpus 3 --gpu_cost_h 12 --target_util 0.6` — 推理服务月度账单估算（无需 GPU）

## 需要环境（按提示自行启动）

- `python scripts/capacity.py` — 样例 1：容量规划脚本（把 6.3 计算题做成可复用工具）
- `python scripts/token_bucket.py` — 样例 5：按 token 预算的令牌桶限流（网关可照抄）
- `python scripts/slo_report.py` — 样例 6：压测结果 → SLO 达标报告

## 通用起步实验 labs/

六个 CPU 实验覆盖检索评测、显存预算、成本核算、RL 数据流模拟、检索问答服务与全量单测。

`qa_service.py` 是长驻进程（`python labs/qa_service.py --port 8000`），另开终端访问 `http://localhost:8000/healthz` 与 `/ask?q=GPU&tenant=a`。


## 参考资料（可在课程代码页点击）

- [vLLM 官方文档](https://docs.vllm.ai/en/latest/)
- [vLLM 性能调优](https://docs.vllm.ai/en/latest/configuration/optimization/)
- [SGLang 官方文档](https://docs.sglang.ai/)
- [NVIDIA Orca 论文](https://www.usenix.org/conference/osdi22/presentation/yu)
- [TensorRT-LLM 仓库](https://github.com/NVIDIA/TensorRT-LLM)
- [TGI 文档](https://huggingface.co/docs/text-generation-inference)

## 合规说明

脚本用于教学复现与工程练习，不构成性能保证；GPU 实验结果需在锁定的驱动、框架、模型与硬件环境中验证。不要提交真实账号、密钥或客户敏感数据。
