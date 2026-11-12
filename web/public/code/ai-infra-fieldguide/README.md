# AI Infra 图解手册资料包 · 代码包

图解手册以 277 页 PDF 为主（购买后在账户内下载）；本代码包附上课程公共起步实验，让你在读图的同时能用 CPU 实验对照「显存 / 成本 / 检索评测」的真实数字。

## 一键运行

需要 Python 3.11+（标准库为主）。在本目录执行：

```bash
python run_all.py
```

Windows 可在 PowerShell 执行 `./run.ps1`，macOS/Linux 可执行 `sh run.sh`（等价调用 run_all.py）。

## 通用起步实验 labs/

六个 CPU 实验覆盖检索评测、显存预算、成本核算、RL 数据流模拟、检索问答服务与全量单测。

`qa_service.py` 是长驻进程（`python labs/qa_service.py --port 8000`），另开终端访问 `http://localhost:8000/healthz` 与 `/ask?q=GPU&tenant=a`。


## 参考资料（可在课程代码页点击）

- [vLLM 官方文档](https://docs.vllm.ai/en/latest/)
- [PyTorch 官方文档](https://pytorch.org/docs/stable/)
- [NCCL User Guide](https://docs.nvidia.com/deeplearning/nccl/user-guide/docs/)

## 合规说明

脚本用于教学复现与工程练习，不构成性能保证；GPU 实验结果需在锁定的驱动、框架、模型与硬件环境中验证。不要提交真实账号、密钥或客户敏感数据。
