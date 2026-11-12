# vLLM / SGLang 推理优化 · 代码包

KV 显存估算、逐 token 计时、并发矩阵压测、量化冒烟与成本核算脚本。CPU 可直接跑 kv_memory.py / cost.py；其余需要已运行的推理服务或 GPU。

## 一键运行

需要 Python 3.11+（标准库为主）。在本目录执行：

```bash
python run_all.py
```

Windows 可在 PowerShell 执行 `./run.ps1`，macOS/Linux 可执行 `sh run.sh`（等价调用 run_all.py）。

## 本次会自动运行（CPU 可跑）

- `python scripts/kv_memory.py --layers 28 --kv_heads 4 --head_dim 128 --context 4096 --concurrency 64 --weights_gib 14 --gpu_gib 24` — KV 显存估算（无需 GPU）
- `python scripts/cost.py --tok_per_h 2400000 --gpu_cost_h 12 --gpus 1 --util 0.7` — 每百万 token 成本核算（无需 GPU）

## 需要环境（按提示自行启动）

- `python scripts/quant_check.py` — 样例 3：量化加载 + 精度冒烟（最小闭环）
- `python scripts/observe_lifecycle.py` — 样例 4：单请求生命周期观测（直观看到 Prefill 与 Decode 的分界）
- `python scripts/sweep.py` — 样例 5：并发矩阵自动实验（多档并发 → CSV → 找 SLO 拐点）
- `python scripts/metrics.py` — 样例 7：拉取 vLLM /metrics 诊断抢占与队列
- `python scripts/bench.py` — 6.3 压测脚本骨架（可直接套用）

## 参考资料（可在课程代码页点击）

- [vLLM 官方文档](https://docs.vllm.ai/en/latest/)
- [vLLM 性能调优](https://docs.vllm.ai/en/latest/configuration/optimization/)
- [SGLang 官方文档](https://docs.sglang.ai/)
- [vLLM 仓库](https://github.com/vllm-project/vllm)
- [SGLang 仓库](https://github.com/sgl-project/sglang)
- [PagedAttention 论文](https://arxiv.org/abs/2309.06180)
- [RadixAttention 论文](https://arxiv.org/abs/2312.07104)
- [Speculative Decoding 论文](https://arxiv.org/abs/2211.17192)
- [GPTQ 论文](https://arxiv.org/abs/2210.17323)
- [AWQ 论文](https://arxiv.org/abs/2306.00978)

## 合规说明

脚本用于教学复现与工程练习，不构成性能保证；GPU 实验结果需在锁定的驱动、框架、模型与硬件环境中验证。不要提交真实账号、密钥或客户敏感数据。
