# AI Infra 作品集实战营 · 代码包

作品集起步套件：可复现项目骨架 + 检索评测 + 成本模型 + 部署模板 + 全量单测，配 summarize.py 用样例数据演示压测结果汇总，qa_service 可本地演示「带引用的问答服务」。

## 一键运行

需要 Python 3.11+（标准库为主）。在本目录执行：

```bash
python run_all.py
```

Windows 可在 PowerShell 执行 `./run.ps1`，macOS/Linux 可执行 `sh run.sh`（等价调用 run_all.py）。

## 本次会自动运行（CPU 可跑）

- `python scripts/summarize.py scripts/results.csv` — 压测结果汇总（样例 CSV，无需 GPU）

## 需要环境（按提示自行启动）

- `python scripts/kv_memory.py` — 样例 1：KV 显存账（CPU 可跑）

## 通用起步实验 labs/

六个 CPU 实验覆盖检索评测、显存预算、成本核算、RL 数据流模拟、检索问答服务与全量单测。

`qa_service.py` 是长驻进程（`python labs/qa_service.py --port 8000`），另开终端访问 `http://localhost:8000/healthz` 与 `/ask?q=GPU&tenant=a`。


## 参考资料（可在课程代码页点击）

- [vLLM 官方文档](https://docs.vllm.ai/en/latest/)
- [Docker 最佳实践](https://docs.docker.com/build/building/best-practices/)
- [Kubernetes 官方文档](https://kubernetes.io/zh-cn/docs/)
- [Python 官方文档](https://docs.python.org/3/)
- [PagedAttention 论文](https://arxiv.org/abs/2309.06180)
- [AWQ 论文](https://arxiv.org/abs/2306.00978)

## 合规说明

脚本用于教学复现与工程练习，不构成性能保证；GPU 实验结果需在锁定的驱动、框架、模型与硬件环境中验证。不要提交真实账号、密钥或客户敏感数据。
