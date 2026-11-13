# 05｜建立基线：并发、到达率与原始请求记录

> 本节目标：读懂两种负载模型，用一键实训留下可复查的记录。建议阅读 10 分钟，运行与检查约 15 分钟。

```lesson-figure
{"chapter":"05"}
```

## 先读两条泳道，再选择工具

上方闭环中，一个请求完成后才补下一个，在途请求数量受到控制。它适合观察给定并发下的饱和行为，但服务变慢时，发生器也会变慢。

下方开环中，请求按外部到达计划发出，不等待上一请求完成。若到达超过处理能力，队列可能增长，更适合研究给定到达过程下的等待与过载。两者不是谁更高级，而是回答的问题不同。

本课标准库采集器实现固定并发闭环。它不冒充开环发生器；真实服务的到达率实验可使用对应版本经过验证的官方基准工具。

## 一条命令之后，逐项检查产物

```bash
python run_lab.py
```

| 产物 | 性质 | 应检查什么 |
| --- | --- | --- |
| protocol-requests.jsonl | 本机 HTTP 协议执行 | 每次尝试都有 ID、状态、usage 与客户端时间 |
| baseline.jsonl | 合成教学记录 | 作为课堂基线，不能标为 GPU 实测 |
| candidate.jsonl | 合成教学记录 | 单变量改动的课堂对照 |
| balanced.jsonl | 合成教学记录 | 用于另一组决定与迁移练习 |
| summary.json | 可重算汇总 | 能从原始记录得到，不只给最终截图 |
| manifest.json | 环境与文件校验 | 记录 Python、系统、来源及哈希 |
| report.html | 离线结果页 | 数据性质、单位、阈值与窗口清楚 |

这套流程在本机完成协议请求；三组性能形状由确定性公式构造，只用于练习指标与决定。两者都是真实交付文件，但证据性质不同。

## 请求窗口从哪里开始，到哪里结束？

本课汇总从该组最早 started_s 到最晚 finished_s；失败同样占据窗口。客户端闭环的本次请求时间不包含线程池排队前尚未发起的等待；整体窗口则覆盖所有已提交任务的执行。

要回答外部用户从何时开始等，还需在真实入口记录到达时间，不能用缺失的时间字段推导完整用户体验。

## 先看记录，再看 P95

P95 是一组观测的分位数，不是一个最慢请求，也不表示“所有请求都在这个时间内”。本工具明确采用按请求观测的线性插值分位数，并保留样本数。样本过少时，不要拿小数点后的精度伪装统计把握。

```bash
python lab.py analyze outputs/baseline.jsonl --ttft 1 --tpot-ms 50 --hourly-cost 12
```

查看 requests、failures、measurement_window_s、metric_complete。再查看 TTFT 与每请求平均 TPOT 分布。若质量覆盖或计量完整性不足，先处理数据缺口，而不是继续比较收益。

## 指标采集：标签和累计值必须保留

模拟器的 /metrics 返回带 model_name 与 engine 标签的文本。解析时按明确的标签集合选择序列，不能把两个模型或引擎悄悄加在一起。

```bash
python -m unittest test_lab.HttpTests.test_real_metrics_can_be_parsed -v
python -m unittest test_lab.ProtocolTests.test_do_not_merge_tenants_or_engines -v
python -m unittest test_lab.ProtocolTests.test_counter_history_and_reset -v
```

指标不存在应报告缺失。真实 vLLM 的指标名还会随版本变化；本课示例使用明确列出的名称，迁移时核对该版本官方指标表。

## 独立练习

从任意一组 JSONL 选一个成功请求和一个失败请求，写出它们怎样进入错误率、时延统计和窗口。再说明为什么不能只删除失败行后计算“成功率 100%”。

```answer
错误率分母包括所有尝试；失败不会伪装成零时延，也不进入成功请求的 TTFT 分位数，但失败仍占据测量窗口并影响错误率。报告必须同时呈现成功请求的时延与全体尝试的失败情况，只给成功者的漂亮曲线是不完整的。
```

## 昇腾实测：从环境验收到三轮基线

完整步骤见实训包 ASCEND_RUNBOOK.md。填写并核对档案，手动启动服务，保存实际参数与日志；通过环境检查和接口冒烟后运行：

```bash
python experiment.py run --profile profiles/my-baseline.json --inventory evidence/inventory.json --out outputs/ascend-baseline --requests 30 --concurrency 2 --repeat 3 --warmup 2 --ttft 1 --tpot-ms 50 --hourly-cost 12
```

每轮暖机单独保存，随后采集正式请求及窗口前后 /metrics。产物包含 profile、inventory、workload、quality-rules、逐轮 JSONL、汇总、UTC 窗口与哈希清单。缺失指标明确记录不可用，不补零；必须使用新输出目录，避免覆盖原始证据。

30 次、3 轮只是小规模训练起点。检查每轮结果与范围、实际输入/输出长度、失败和质量覆盖；正式容量结论需要更代表性的业务负载、足够样本、更多重复和独立到达模型。循环同一材料可能引入前缀复用，缓存策略必须事先说明。

相同 max_tokens 不保证实际生成长度相同。课包材料问答按独立规则检查答案与格式；开放业务还要独立质量集和人工复核。

进阶任务：采用 ABBA 或交错顺序重复基线/改动组，记录后台任务与温度变化，判断差异是否大于轮次波动。中位数与分位数不自动提供统计显著性，不把三轮小实验包装成生产容量保证。

## 本章交付

提交原始记录、汇总、哈希清单及两条请求的口径解释。下一章用它们回答开头的问题：为什么总吞吐上升了，改动仍可能应该被拒绝？

## 原始资料与适用边界

- [vLLM 官方服务压测工具：按部署版本核对](https://docs.vllm.ai/en/latest/cli/bench/serve/)

具体版本、计量与实验范围以本课说明为准；教学组织和评分是本课程的应用设计，不代表外部机构审定或合作。
