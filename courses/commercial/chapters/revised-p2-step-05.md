## 本章实战：把“支持某种量化”变成有证据的能力矩阵

候选引擎的介绍页写着支持量化，团队便准备直接迁移。实际模型产物的格式、目标 NPU、所选版本和流式 usage 却没有逐项核对。本章要求你先审清能力缺项，再谈性能与费用。

A 档实际执行教学能力矩阵的集合检查；B 档必须用真实版本资料、启动记录和业务冒烟补证。ready_for_probe 只表示声明条件完整，可以继续验证，不表示引擎已经在设备上通过。

| 矩阵行 | 应保存的证据 |
| --- | --- |
| 模型/量化产物 | 权重与格式、revision、分组或校准信息 |
| 运行环境 | 卡型、驱动、CANN、框架与引擎配套关系 |
| 服务协议 | 实际流式字段、usage、错误与终止条件 |
| 质量回归 | 固定问题集、权限/拒答、关键任务退化 |
| 性能与资源 | 同一窗口、工作量、失败、峰值与代价 |

图中“支持矩阵”是部署选择的依据，实际启动和业务请求是执行证据，两者不能合并成一个绿色勾。当前 latest 文档也不能替代历史实验所用版本的记录。

```bash
python run_chapter.py --case baseline --out capability-baseline
python run_chapter.py --case fault --out capability-fault
python run_chapter.py --case transfer --out capability-transfer
```

基线的教学候选声明四项都具备，missing 为空；故障候选缺 stream-usage 与 quality-set；迁移环境缺 model-format。actual_engine_verified 始终为假，因为集合规则没有实际启动模型。

不要为了让矩阵全绿而把未知填成支持。缺 usage 可以改计量方案并明确边界，缺质量集应先补题，缺目标格式支持则可能需要换产物或引擎；每种缺口的下一步不同。

```answer
格式名称相同不保证模型产物、算子和硬件都匹配。基线只是“可以继续冒烟”，故障和迁移组指出应补的证据。反证之一是实际服务把参数忽略或回退到了另一模式，即使启动成功也不满足原比较条件，需要核对生效配置与原始日志。
```

独立交付：为两个真实或明确标为教学的候选填同一矩阵，逐行标资料依据、查询日期、实际执行与未知项。只有具备实际环境时才填写启动和请求结果；换环境另建档案，不覆盖旧记录。最后给出采用、拒绝或补测决定，而非只列优点。

来源：[vLLM Ascend Feature Matrix](https://docs.vllm.ai/projects/ascend/en/latest/user_guide/support_matrix/feature_matrix.html)、[版本策略](https://docs.vllm.ai/projects/ascend/en/latest/community/versioning_policy.html)。
