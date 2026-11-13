## 本章实战：设备秒减少，可能只是拒绝了更多任务

一份平台报告显示资源时间下降，于是宣称成本优化成功。但有些任务根本没有获得资源，另一些缺少结束时间。你要把设备时间、实际计费、业务产出和记录完整性分开核对，再决定是否可以谈“更省”。

本章运行准入规则并汇总已声明时长，价格保持未知，不查询或编造厂商报价。先修是资源单位、时间窗口与有效产出。图中的费用支持链需要真实账单/合同口径，不能从设备利用率直接推电费或云账单。

### 一张资源时间账

一个1设备单位任务运行10秒，另一个2单位任务运行20秒，声明分配量为 `1×10+2×20=50设备秒`。它不是50秒墙钟时间，也不是50次业务请求。若第二项缺少时长，已知部分不能被当成完整总量，缺失也不应自动算成零费用。

| 账本 | 应明确的条件 |
| --- | --- |
| 分配时间 | 何时获得/释放资源，预留与实际使用区别 |
| 计费时间 | 供应商、资源类型、起止、闲置和最小计费粒度 |
| 业务产出 | 完成且符合质量/时延的任务，失败不能删掉 |
| 平台开销 | 加载、等待、复制、重试与运维的边界 |
| 完整性 | 缺失、重置、重复与不同窗口怎样处理 |

```bash
python run_chapter.py --case baseline --out accounting-baseline
python run_chapter.py --case fault --out accounting-fault
python run_chapter.py --case transfer --out accounting-transfer
```

基线核对50设备秒、price=null；故障组缺时长，应看到resource_time_complete=false与missing_duration_ids。迁移组收紧准入，分配量可以变小，但必须同时读取被拒绝或Pending的任务，不能把少做工作包装成效率提高。

actual-admission-policy 表示规则在当前Python进程执行，输入的设备数和时长仍是教学声明。本工具没有测量实际GPU/NPU占用，也没有证明任务质量或完成情况。

```answer
资源时间有助于建立账本，但不是最终成本效率。缺失时长应阻止完整成本结论；拒绝更多任务可能降低分配量，却降低业务可用性。反证之一是原报告只比较了不同长度、不同质量的任务，必须先对齐有效产出与计费窗口。
```

独立任务：给三项业务任务定义完成和质量条件，保留一项失败与一段闲置，再写同窗口费用/有效产出公式。真实昇腾环境到位后，收集实际资源生命周期和账单口径，与P1可信计量结果关联；价格未知时写未知，绝不填“免费”。

来源：[Google SRE SLO](https://sre.google/sre-book/service-level-objectives/)、[Kubernetes 资源管理](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/)。
