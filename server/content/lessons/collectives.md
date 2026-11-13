# 通信排障：从 Rank 卡住到 Collective 一致性

<!-- commercial-depth:start -->
```chapter-delivery
{"uid": "collectives"}
```

<!-- commercial-depth:end -->

> 学习目标：按 rank 日志与拓扑定位一次分布式卡顿。
> 建议阅读与推演：35 分钟；实验时间另计。课程版本：2026.11。

## 从一个工程问题开始

三个 rank 已进入 all_reduce，第四个因数据异常退出，其余进程一直等。表面像网络故障，根因可能是控制流不一致。

## 原理与因果关系

Collective 需要通信组成员以相容顺序参与，张量形状与 dtype 也要匹配。先查所有 rank 的第一处异常，再查驱动、网卡、拓扑和超时。增大 timeout 可能只延迟发现。调试日志应在隔离实验启用，避免长期高开销。

## 跟着推演一个例子

为每个 rank 记录 step、collective 前后标记和数据 batch ID。若 rank 2 在 step 10 数据转换时报错，其余停在 step 10 的同步，应先复现该数据错误。网络基准正常不代表应用 collective 顺序正确。

## 实验：从复现到独立完成

1. 用 CPU gloo 小程序理解两进程同步，再迁移到受控 GPU。
2. 故意让一个 rank 在固定步退出。
3. 汇总各 rank 第一条异常与最后成功步骤。
4. 给出根因假设、验证证据与清理残留进程办法。

## 常见失败与定位线索

只读 rank 0 日志；一律把 timeout 归咎于 NCCL；残留进程未清理导致下一轮显存异常。

## 验收：交什么，怎样算完成

提交一份能被他人复查的实验记录：环境与版本、执行命令、输入数据、原始输出、结论及局限。

| 维度 | 检查内容 | 分值 |
| --- | --- | --- |
| 问题与口径 | 能说明本节目标与测量边界 | 20 |
| 复现证据 | 输入、命令与原始记录一致 | 30 |
| 对照与解释 | 只改一个条件，解释观察结果 | 30 |
| 边界与表达 | 写出失败、局限和下一步 | 20 |

建议自检线为 70/100，正式结业成绩按对应课程的考核权重计算。没有实际运行的部分必须标为推演。

## 闭卷回想，再打开答案

为什么最后打印出 timeout 的 rank 不一定是最早出错的 rank？

### 参考分析

它可能只是等待缺席成员的受害者；要按统一时间线汇总所有 rank 的早期异常。

### 迁移挑战

将本节实验换成你的项目或另一组输入。先预测会发生什么，再验证；用一段文字解释原结论在哪个条件下失效。下次学习前先不看讲义，重画本节的因果关系。

## 原始资料与版本说明

- [官方文档或原始资料](https://docs.nvidia.com/deeplearning/nccl/user-guide/docs/troubleshooting.html)
- 框架命令和指标名以上课验证的镜像与官方对应版本文档为准。课堂数字均明确区分教学算例和本人实测，不构成性能保证。

<!-- commercial-depth:start -->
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
<!-- commercial-depth:end -->
