## 本章实战：模型状态、激活与瞬时完整参数分开记账

同一个模型能推理却不能训练，因为训练还需要梯度、优化器状态、可能存在的主权重，以及反向所需激活。分片降低某些常驻状态，不会让所有开销都自动除以卡数。本章先建立显式假设的状态表，再解释它为什么只是峰值预算的一部分。

实验实际计算字节，不分配加速卡内存。先修是参数量、dtype字节、优化器与数据并行。不要把“Adam训练固定16字节/参数”当成普遍事实：参数、梯度、master及动量状态的存储取决于具体实现和精度策略。

教学模型只有10个参数，权重2B、梯度2B、master4B、两份动量合计8B。每rank完整状态160B。两rank仅分优化器时，每rank保留40B权重/梯度，加120/2=60B优化器，共100B；全部状态理想均分则80B。四rank时相应为70B与40B。

```bash
python run_chapter.py --case baseline --out training-memory-baseline
python run_chapter.py --case fault --out training-memory-fault
python run_chapter.py --case transfer --out training-memory-transfer
```

基线检查160/100/80三个值；故障组只有一个rank，分片没有这项容量收益；迁移组四rank，理想状态进一步降低。measured_peak=null 与 activation_bytes_included=false 是公式边界，不是应删掉的缺陷。

图中激活、通信缓冲、临时完整参数和优化器更新不应都被画进同一个“参数/卡数”盒子。FSDP等机制可能在计算时materialize完整参数，并产生通信与预取峰值；activation checkpointing又在存储与重算间取舍。

```answer
分片表能比较声明状态的下界，不能证明实际峰值能放下。四rank全分片40B没有包含激活、缓冲和瞬时聚合。一个反证是峰值出现在参数聚合或优化器更新阶段，需按真实阶段测量，不能因为静态表更小就认定一定部署成功。
```

独立任务：分别改变梯度精度、是否存在master、优化器状态大小，预测哪些项改变；再写出真实训练要采集的forward、backward、通信和update峰值。昇腾环境到位后按档案核对框架/分片策略，使用真实内存证据补齐预算，避免套用另一设备的容量。

来源：[ZeRO 论文](https://arxiv.org/abs/1910.02054)、[PyTorch FSDP](https://docs.pytorch.org/docs/stable/fsdp.html)。
