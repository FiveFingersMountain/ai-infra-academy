
## 独立交付实训：算力、复现和质量三类风险怎样触发Plan B

“环境可能有问题”不是可执行风险。写成：设备未在约定日期可用→负责人确认可用窗口→先交协议与统计验证→硬件吞吐结论仍待验；模型格式不受支持→保存错误与版本→选择受支持候选或缩小范围→不声称原模型已运行；质量退化→冻结失败题→撤回性能收益决策→重新校准或拒绝方案。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

课包以依赖图检查计划是否可安排。基线满足输入依赖与工时预算；故障出现环，无法进入有效的验收顺序；迁移计划虽无环却超预算。schedulable不等于fits_budget，两者都通过也不保证研究结果正确或项目按时完成，因为工时是声明估计。

参考答案：设备缺失时合理缩小到方法、协议和CPU边界验证，但报告中的“昇腾性能提升”必须保持未知；不能把CPU耗时乘一个系数推测NPU。结果不显著时可以交付负结果和改进实验设计，不用改指标或删失败制造成功。

独立任务：为三类风险分别写一个量化触发条件、负责人、区分实验、范围变化和停止条件。加入一个会使你主动终止当前方案的观察。评审应检查Plan B保留了哪些学习目标、失去了哪些结论，而不是只看项目是否“有东西展示”。环境变化使用新profile与数据版本，旧实验可继续复查。

参考：[ACM Artifact Review](https://www.acm.org/publications/policies/artifact-review-and-badging-current)。
