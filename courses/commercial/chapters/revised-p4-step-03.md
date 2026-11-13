## 本章实战：用通信下界筛查假设，用真实时间轴决定瓶颈

八卡训练比两卡慢，团队准备继续增加卡数。你要先核对数据并行组、梯度payload、通信算法假设与有效链路，再说明计算/通信重叠和等待为什么需要单独观察。

本章算术使用理想ring AllReduce：每rank的传输量为 `2×(n-1)/n×payload`。它不是所有HCCL/NCCL算法的统一流量公式；实际实现可能选择不同拓扑、分桶、协议与算法。本章不执行集合通信。

```bash
python run_chapter.py --case baseline --out communication-baseline
python run_chapter.py --case fault --out communication-fault
python run_chapter.py --case transfer --out communication-transfer
```

两rank、1GiB payload、假设8GiB/s时，理想传输下界0.125秒。故障组八rank且链路假设只有1GiB/s，下界1.75秒，相对声明的0.5秒计算时间为3.5倍。迁移组提高假设带宽到16GiB/s，下界降为0.109375秒；改变的是模型输入，不是已完成硬件升级。

| 必须分开的时间 | 需要的证据 |
| --- | --- |
| 等待其他rank | 各rank进入通信前的阶段进度 |
| 实际通信 | 具体算法、payload、拓扑、开始/结束与状态 |
| 可重叠部分 | 计算/通信时间轴，不能简单相加 |
| 关键路径尾部 | 分桶、straggler、同步及最后完成的依赖 |
| 数据加载/存储 | 通信前是否已经被输入瓶颈拖慢 |

图中DP梯度聚合、TP层内交换、PP阶段传输与EP路由交换分别标注；它们的payload和参与组不同。不能把一个ring算例推广成整个3D并行训练的通信账。

```answer
下界超过计算时间提示应优先核对通信假设，但不能独立证明当前瓶颈。若实际存在充分重叠，直接将两段时间相加会高估步时；若某rank数据加载晚到，等待可能被错误记作通信慢。反证来自同一任务的真实阶段时间轴，必要时重建模型。
```

独立交付：固定payload只改变rank数，再固定rank数改变有效带宽，保留全部假设；为真实昇腾训练列出并行组、HCCL、拓扑、分桶、阶段与失败记录。环境到位后与单机参照和实际时间轴核对，不把标称带宽直接当有效链路。

来源：[PyTorch Distributed](https://docs.pytorch.org/docs/stable/distributed.html)、[Megatron-LM](https://arxiv.org/abs/1909.08053)、[Ascend PyTorch](https://github.com/Ascend/pytorch)。
