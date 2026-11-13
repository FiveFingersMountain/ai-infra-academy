
## 独立交付实训：加卡之前先算能分什么、要交换什么

TP 分张量计算，PP 分层/阶段，DP 复制模型处理不同请求，EP 分专家。这些切分对象不同，收益约束也不同。多卡让模型装得下，不保证同一个请求更快；面试答辩应先给设备拓扑与业务目标，再选择并行策略。

对理想 ring all-reduce，每 rank 数据流量约 `2×(n-1)/n×M`。n=2、M=128 MiB、假设有效带宽16 GiB/s，通信下界为 0.0078125 秒。没有计入启动、拓扑、竞争与同步，所以不能把倒数当真实吞吐。PP 在等长阶段、无额外重叠成本的简化模型中利用率为 m/(m+p-1)；4阶段仅1个微批时为25%，气泡75%。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

基线复算 ring 预算，故障观察少微批 PP 气泡，迁移计算专家跨设备通信字节。它们是三个不同成本模型，不是已经执行集合通信或 MoE 推理。`collective_executed=false` 必须保留在报告中。

参考答案：若显存能容纳且短请求交互优先，先比较单副本与多副本数据并行，不必默认上 TP；若必须切模型，核对设备间有效带宽与框架切分支持。增加 microbatch 可填充 PP 气泡，却可能增加内存、排队和首 token 时间，不能只优化利用率。

独立作业：提交一页并行方案，包含切分对象、每卡状态、通信类型、最慢链路、失败恢复和待测指标。昇腾环境提供后以 HCCL 微基准及实际引擎任务验证，不使用 NCCL 命令成功与否推断 HCCL 支持。

参考：[PyTorch distributed](https://docs.pytorch.org/docs/stable/distributed.html)。
