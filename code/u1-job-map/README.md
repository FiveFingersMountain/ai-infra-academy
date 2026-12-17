# 岗位地图与学习诊断 · 代码包

免费自测配套包：用检索评测与显存预算两个小实验，直观感受「模型服务工程师」与「平台工程师」分别要交付什么，再回测评页对缺口。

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

- [Python 官方教程](https://docs.python.org/3/tutorial/)
- [vLLM 官方文档](https://docs.vllm.ai/en/latest/)
- [Kubernetes 官方文档](https://kubernetes.io/zh-cn/docs/)

## 合规说明

脚本用于教学复现与工程练习，不构成性能保证；GPU 实验结果需在锁定的驱动、框架、模型与硬件环境中验证。不要提交真实账号、密钥或客户敏感数据。
