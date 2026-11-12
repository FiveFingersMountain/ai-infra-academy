# 分布式训练与 RL Infra · 代码包

训练显存账、DDP/FSDP 骨架、NCCL 带宽自测、checkpoint 模板、MFU 与 RL 预算计算。train_mem.py / mfu.py / rl_budget.py 在 CPU 上即可跑；多卡脚本需 torchrun + GPU。

## 一键运行

需要 Python 3.11+（标准库为主）。在本目录执行：

```bash
python run_all.py
```

Windows 可在 PowerShell 执行 `./run.ps1`，macOS/Linux 可执行 `sh run.sh`（等价调用 run_all.py）。

## 本次会自动运行（CPU 可跑）

- `python scripts/train_mem.py --params 7 --seq 2048 --batch 4 --hidden 4096 --layers 32` — 7B 训练显存粗算（无需 GPU）
- `python scripts/mfu.py --tokens_per_s 12000 --params 1.5 --peak_tflops 312` — MFU 估算（无需 GPU）
- `python scripts/rl_budget.py --prompts 256 --gen_tokens 512 --gen_tps 2000 --train_step_s 8` — RL rollout 资源占比（无需 GPU）

## 需要环境（按提示自行启动）

- `python scripts/ddp_min.py` — 样例 2：DDP 最小骨架（单机多卡可跑）
- `python scripts/fsdp_shard.py` — 样例 3：FSDP 分片配置片段
- `python scripts/ckpt.py` — 样例 4：可恢复 checkpoint（权重 + 优化器 + 调度器 + step）
- `python scripts/nccl_bw.py` — 样例 5：NCCL 带宽自测（多卡可跑）

## 通用起步实验 labs/

六个 CPU 实验覆盖检索评测、显存预算、成本核算、RL 数据流模拟、检索问答服务与全量单测。

`qa_service.py` 是长驻进程（`python labs/qa_service.py --port 8000`），另开终端访问 `http://localhost:8000/healthz` 与 `/ask?q=GPU&tenant=a`。


## 参考资料（可在课程代码页点击）

- [PyTorch FSDP 文档](https://pytorch.org/docs/stable/fsdp.html)
- [PyTorch DDP 文档](https://pytorch.org/docs/stable/notes/ddp.html)
- [DeepSpeed ZeRO 文档](https://www.deepspeed.ai/docs/config_init/)
- [Megatron-LM 仓库](https://github.com/NVIDIA/Megatron-LM)
- [NCCL Troubleshooting](https://docs.nvidia.com/deeplearning/nccl/user-guide/docs/troubleshooting.html)
- [ZeRO 论文](https://arxiv.org/abs/1910.02054)
- [Megatron-LM 论文](https://arxiv.org/abs/1909.08053)
- [GRPO / DeepSeekMath 论文](https://arxiv.org/abs/2402.03300)
- [Verl 仓库](https://github.com/volcengine/verl)
- [FlashAttention 论文](https://arxiv.org/abs/2205.14135)

## 合规说明

脚本用于教学复现与工程练习，不构成性能保证；GPU 实验结果需在锁定的驱动、框架、模型与硬件环境中验证。不要提交真实账号、密钥或客户敏感数据。
