## 专题独立任务：分布式训练：DDP、FSDP 与通信账单

两个rank样本数不同，直接平均局部均值造成梯度偏差。

### 本专题的交付目标

算术梯度与真实DDP执行分别记录，HCCL未执行不填通过。

### 机制与完整实验说明

本专题与主线课程复用同一机制实验，下面嵌入完整说明供独立学习，不把重复机制计为新增原创实验。专题图、场景、迁移追问与验收目的另行设计。

### 复用机制：步骤② 选并行：DDP / ZeRO / FSDP：分的是什么（墙 2：并行分不清）

## 本章实战：两个rank的平均梯度，不总是全局平均梯度

一个rank处理1个样本，另一个处理2个，训练代码各自对本地loss取均值后直接平均两rank。它看起来像正常DDP，却与全局三个样本的平均不一致。本章把数据分片、loss归一化与状态分片放回各自的位置。

CPU实验对明确的样本梯度贡献执行归约算术，不运行HCCL。等量样本时，平均局部均值可以等于全局均值；不等量时必须按样本数或实际损失归一化口径处理。若损失还按token/权重归一化，分母也要相应变化。

| 概念 | 分的是什么 | 不能直接推断什么 |
| --- | --- | --- |
| DDP | 各rank数据与同步梯度 | 单卡模型状态一定减少 |
| ZeRO/FSDP | 某些参数/梯度/优化器状态 | 数据归一化自动正确或通信更少 |
| 梯度累积 | 多次microbatch的本地贡献 | 每次本地均值直接相加就等于目标大批次 |

教学不等量分片为 [1] 与 [3,5]：局部均值1和4，直接平均得2.5；全局和9除以3得3。若后端平均各rank梯度，要让局部均值按 `world_size×local_count/global_count` 缩放，这里是2/3与4/3。具体框架和loss归约需实际核对，不能不看语义地照抄系数。

```bash
python run_chapter.py --case baseline --out gradient-baseline
python run_chapter.py --case fault --out gradient-fault
python run_chapter.py --case transfer --out gradient-transfer
```

基线等量分片时两种方法一致；故障组不等量时unweighted_rank_mean=2.5、weighted_mean=3；迁移组 [2,4,6] 与 [8] 的全局平均为5，直接平均rank均值却为6。核对sample_counts、ddp_loss_scales和full_batch_mean。

图中的数据分片与状态分片使用不同支撑关系；梯度聚合后才执行对应优化器更新。不要把“参数已经分片”当成loss分母正确的证据，也不要因为loss下降就跳过数值参照。

```answer
等量场景的正确结果不能外推到不等量、变长token或梯度累积。样本数是本例的正确权重，真实loss可能需要token数等分母。反证之一是padding被计入loss，表面的batch计数相同，实际有效贡献仍然不同。应与单进程全量参照比较，而不是只核对两个分布式实现彼此一致。
```

独立任务：增加第三个不等量分片，再构造“样本相等但有效token不等”的情况，写出正确分母。真实PyTorch/torch_npu实验先验证单进程参照，再执行分布式；保留输入、loss归约、梯度与更新差异，不宣称CPU算术已经验证HCCL。

来源：[PyTorch DDP 设计](https://docs.pytorch.org/docs/stable/notes/ddp.html)、[DDP API](https://docs.pytorch.org/docs/stable/generated/torch.nn.parallel.DistributedDataParallel.html)。


### 本专题迁移题

将等样本改为不等样本，推导DDP平均语义下的loss缩放；再区分分片对象。

先独立预测，再运行本专题课包的baseline、fault与transfer。复用机制的参考答案只覆盖教学输入；新场景须提交自己的证据和决定。

### 专题验收

算术梯度与真实DDP执行分别记录，HCCL未执行不填通过。 以原始结果为依据，补齐环境、命令、失败、反证、结论和局限；没有执行的设备项继续待验。
