## 本章实战：把 TP、PP、EP 的代价分别算一遍

“八张卡比两张卡快”不是架构结论。TP 拆张量并引入层内通信，PP 拆阶段并出现流水气泡，EP 按专家路由产生不同的数据交换与负载不均。你需要先指出模型如何分、数据在哪里流，再选择最小验证。

本章执行三种明确假设下的算术模型，不执行多卡或 HCCL。图上的层内集合通信、阶段间激活传输、专家 dispatch/combine 必须分开，不能用一条“多卡通信”箭头代替。

| 路径 | 本章可算的部分 | 未覆盖的关键因素 |
| --- | --- | --- |
| TP 的集合通信 | 声明 payload 的理想 ring AllReduce 字节下界 | 实际算子、拓扑、重叠、链路竞争 |
| PP 的填充/排空 | 等时阶段、简单流水的利用率 m/(m+n-1) | 阶段不均、具体训练/推理调度、激活内存 |
| EP 的路由交换 | 声明 remote fraction 下 dispatch+combine 总量 | 热专家、每链路拥塞、路由分布与容量限制 |

```bash
python run_chapter.py --case baseline --out parallel-baseline
python run_chapter.py --case fault --out parallel-fault
python run_chapter.py --case transfer --out parallel-transfer
```

基线两 rank、集合通信 payload=128MiB，理想链路 16GiB/s，本例 AllReduce 下界为 0.0078125 秒，不是实际端到端耗时。故障组四阶段却只有一个 microbatch，理想利用率 1/4，气泡 3/4。迁移组 1024 token、hidden=4096、每值2字节、75%远端路由，dispatch+combine 声明总量为12MiB。

三组数字属于不同模型，不能放在同一坐标轴上宣布谁最快。先用它们识别缺口：容量不足、通信主导、气泡严重还是路由不均，再安排真实实验。

```answer
加卡改变容量、计算切分与通信，不保证线性提速。PP 小 microbatch 数会让阶段闲置，EP 总字节少也可能因热点链路而慢。反证可以来自 profiler：实际关键路径在 CPU/存储，而不是图中假设的通信，此时应回到证据重新排序优化优先级。
```

独立任务：固定模型与业务目标，分别写一个选择 TP、PP、EP 的必要条件和拒绝条件；为真实昇腾环境列卡间拓扑、HCCL、并行组、峰值内存与质量核对项。提交算式、单位、三组原始结果和一个未被本章模型覆盖的瓶颈。

来源：[Megatron-LM 论文](https://arxiv.org/abs/1909.08053)、[GPipe 论文](https://arxiv.org/abs/1811.06965)、[PyTorch 分布式概览](https://docs.pytorch.org/tutorials/beginner/dist_overview.html)。
