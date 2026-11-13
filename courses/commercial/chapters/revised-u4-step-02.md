
## 独立交付实训：里程碑交付的是证据，不是到了第几周

研究项目顺序为问题与来源→可复现基线→受控改动→消融与反例→复验与报告。时间表应依据依赖、算力与人力制定，而不是默认每项一周。每个里程碑写输入、产物、判定、负责人和阻断条件；基线无法复现时，不得跳到“优化成功”。

本节提供配对结果的实际CPU bootstrap分析。对同一批输入，候选减基线得到逐对差异；先检查配对有效性，再计算均值和百分位区间。基线差异全部为1，区间自然为[1,1]，这仅展示方法，不代表真实研究拥有确定收益。故障故意让调参集与留出集ID重叠，必须报告泄漏；迁移使用正负混合差异，允许区间跨过0。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

观察 paired_count、mean_difference、interval_95_percentile、tuning_holdout_overlap。小样本、相关请求、不同硬件负载和调参泄漏都可能破坏解释；bootstrap不会自动消除偏差，也不证明因果。性能改善与质量不退化需要分别评价，不能用一个置信区间包办。

独立任务：在实验前冻结主指标、最小实际价值、样本构造和停止规则。设计只移除一个机制的消融，保留所有轮次与执行顺序；无法控制的变量写入局限。把教学输入换成真实昇腾测量时新建数据版本，记录冷/热状态、环境与质量题集，不能事后选择最好的一轮。验收是一份可重算的里程碑证据表和对不确定性的准确说明。

参考：[NumPy 对 bootstrap 的示例与方法边界](https://numpy.org/doc/stable/reference/random/generated/numpy.random.Generator.choice.html)（本课运行仅使用Python标准库抽样）；[ACM Artifact Review](https://www.acm.org/publications/policies/artifact-review-and-badging-current)。
