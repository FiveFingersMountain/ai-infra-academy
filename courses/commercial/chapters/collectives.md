## 专题独立任务：通信排障：从 Rank 卡住到 Collective 一致性

一张rank日志报超时，不等于该rank是根因。比较所有rank的匹配序列与缺失记录。

### 本专题的交付目标

collective不是通用全局barrier；构造日志不构成实际集合通信验收。

### 机制与完整实验说明

本专题与主线课程复用同一机制实验，下面嵌入完整说明供独立学习，不把重复机制计为新增原创实验。专题图、场景、迁移追问与验收目的另行设计。

### 复用机制：步骤⑤ 排 hang：NCCL 排障（墙 5：hang 排不出）

## 本章实战：报错的rank不是自动找到的根因

rank0报告通信超时，其他rank还在等待。直接重启可以清空现场，却不能解释是数据加载落后、某rank先异常退出，还是集合通信的组、顺序、形状或dtype不一致。本章先检查可观察的匹配条件，再设计区分根因的下一项检查。

A档真实分析明确构造的rank记录，不执行NCCL/HCCL。集合通信有参与与匹配要求，但不能把所有调用都理解成同一个全局barrier；异步返回、设备stream、Work完成与错误传播按具体后端/版本核对。

### 一份够用的日志契约

| 字段 | 为什么需要 |
| --- | --- |
| 运行/进程组/成员 | 同一序号不一定属于同一通信组 |
| rank/local_rank | 逻辑身份与本机设备选择不同 |
| step与操作序号 | 跨rank对齐进度，而不是比较最后一行 |
| collective类型/shape/dtype | 调用顺序相同仍可能数据契约不同 |
| 进入、完成、最早异常 | 区分没到达、未完成和先发生的错误 |
| 时间与时钟条件 | 不把未对齐主机时钟直接相减 |

图中先找缺失或不一致的参与，再关联计算、数据与网络证据。GPU利用率高不能单独证明正在有效训练，也不能单独证明处于通信自旋。

```bash
python run_chapter.py --case baseline --out collective-baseline
python run_chapter.py --case fault --out collective-fault
python run_chapter.py --case transfer --out collective-transfer
```

基线两rank先all-reduce再broadcast，没有记录到的顺序分歧。故障组把rank1第二项改成all-gather，应定位sequence=1；迁移组缺少rank1的第二项，应指出缺失成员。root_cause_proven=false：找到最早记录分歧，是诊断线索，不是已经证明物理网络或某段代码是唯一根因。

### 保留现场后的排查顺序

先确认运行身份、所有rank是否仍存活及最早异常，再对齐数据/计算/通信阶段；检查组成员、调用签名和设备映射；最后根据证据进入拓扑、链路或后端诊断。CUDA/NCCL与Ascend/HCCL的日志变量和工具按各自版本使用，不能机械改一个后端名就称为迁移完成。

```answer
故障组说明两个rank没有在同一序号调用匹配操作；迁移组说明证据不完整或某参与者未到达，不能自动选rank0为根因。若日志只记录了操作名，就不能证明shape/dtype匹配。反证来自更早的OOM、数据错误或进程退出，需要回溯而非只读最后的超时报错。
```

独立任务：增加一个同操作不同shape的反例，以及一个不同进程组恰好同序号的情况，说明日志还缺哪些字段。提交时间轴、至少两个候选原因、区分检查和恢复后的同任务验证。真实集群上的故障注入只在授权测试环境进行，不在生产作业上随意杀rank。

来源：[PyTorch Distributed](https://docs.pytorch.org/docs/stable/distributed.html)、[PyTorch DDP设计](https://docs.pytorch.org/docs/stable/notes/ddp.html)、[Ascend PyTorch](https://github.com/Ascend/pytorch)。


### 本专题迁移题

增加shape、dtype或group差异，并解释还需哪些日志区分程序分歧与链路故障。

先独立预测，再运行本专题课包的baseline、fault与transfer。复用机制的参考答案只覆盖教学输入；新场景须提交自己的证据和决定。

### 专题验收

collective不是通用全局barrier；构造日志不构成实际集合通信验收。 以原始结果为依据，补齐环境、命令、失败、反证、结论和局限；没有执行的设备项继续待验。
