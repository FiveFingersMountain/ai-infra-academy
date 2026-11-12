# 大学先修：第一个 AI 工程作品 · 代码包

零基础也能跑通的小实验：检索评测（Hit@k / MRR）、显存预算、成本核算、RL 数据流模拟与全量单测，全程标准库 + CPU，先建立「能复现、能解释」的工程习惯。

## 一键运行

需要 Python 3.11+（标准库为主）。在本目录执行：

```bash
python run_all.py
```

Windows 可在 PowerShell 执行 `./run.ps1`，macOS/Linux 可执行 `sh run.sh`（等价调用 run_all.py）。

## 需要环境（按提示自行启动）

- `python scripts/schedule_cli.py` — 样例 1：课表 CLI（W1 的 Lab1 骨架）
- `python scripts/mini_rag.py` — 样例 2：最小 RAG 检索（W3 的 Lab3 骨架，BM25 风格关键词检索）

## 通用起步实验 labs/

六个 CPU 实验覆盖检索评测、显存预算、成本核算、RL 数据流模拟、检索问答服务与全量单测。

`qa_service.py` 是长驻进程（`python labs/qa_service.py --port 8000`），另开终端访问 `http://localhost:8000/healthz` 与 `/ask?q=GPU&tenant=a`。


## 参考资料（可在课程代码页点击）

- [Python 官方教程](https://docs.python.org/3/tutorial/)
- [Python 官方文档](https://docs.python.org/3/)
- [十二要素应用](https://12factor.net/zh_cn/)

## 合规说明

脚本用于教学复现与工程练习，不构成性能保证；GPU 实验结果需在锁定的驱动、框架、模型与硬件环境中验证。不要提交真实账号、密钥或客户敏感数据。
