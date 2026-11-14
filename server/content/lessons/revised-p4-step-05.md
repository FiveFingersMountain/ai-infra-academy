# 步骤⑤ 排 hang：NCCL 排障（墙 5：hang 排不出）

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "revised-p4-step-05"}
```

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

### 接回整门课项目

```course-standard
{"sku": "p4", "task": "hang"}
```

```mermaid
flowchart LR
 S0["rank状态"]
 S1["最后进度"]
 S2["集体操作顺序"]
 S3["根因假设"]
 S0 --> S1
 S1 --> S2
 S2 --> S3
```

审查构造rank日志，定位最早异常与不一致的操作序列。

要留证据：rank、操作序号、首个异常、时钟边界

在本课实训包中运行：

```bash
python run_course.py --task hang
```

本章独立包使用上文 run_chapter.py，两者对应同一机制的不同粒度。

<!-- commercial-depth:end -->
