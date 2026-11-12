# 高阶方向：工程研究项目 · 代码包

研究式工程起步工具：check_n.py 用样例数据演示「重复次数是否足以区分两组吞吐」，可信压测设计、显存/成本模型、RL 数据流模拟与评测基线，帮助你用可复现实验检验假设。

## 一键运行

需要 Python 3.11+（标准库为主）。在本目录执行：

```bash
python run_all.py
```

Windows 可在 PowerShell 执行 `./run.ps1`，macOS/Linux 可执行 `sh run.sh`（等价调用 run_all.py）。

## 本次会自动运行（CPU 可跑）

- `python scripts/check_n.py scripts/a1.csv scripts/a2.csv` — 样本量检查：两组吞吐差异是否可信（样例 CSV）

## 通用起步实验 labs/

六个 CPU 实验覆盖检索评测、显存预算、成本核算、RL 数据流模拟、检索问答服务与全量单测。

`qa_service.py` 是长驻进程（`python labs/qa_service.py --port 8000`），另开终端访问 `http://localhost:8000/healthz` 与 `/ask?q=GPU&tenant=a`。


## 参考资料（可在课程代码页点击）

- [PagedAttention 论文](https://arxiv.org/abs/2309.06180)
- [RadixAttention 论文](https://arxiv.org/abs/2312.07104)
- [ZeRO 论文](https://arxiv.org/abs/1910.02054)
- [Megatron-LM 论文](https://arxiv.org/abs/1909.08053)
- [GRPO / DeepSeekMath 论文](https://arxiv.org/abs/2402.03300)
- [PyTorch Profiler](https://pytorch.org/docs/stable/profiler.html)

## 合规说明

脚本用于教学复现与工程练习，不构成性能保证；GPU 实验结果需在锁定的驱动、框架、模型与硬件环境中验证。不要提交真实账号、密钥或客户敏感数据。
