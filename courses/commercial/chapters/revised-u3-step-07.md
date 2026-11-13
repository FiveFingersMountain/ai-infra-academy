
## 独立交付实训：平台答辩要把容量、资源时间与业务价值连起来

租户 A 分配1卡10秒，B分配2卡20秒，已分配资源时间为50卡秒。这不是50秒墙钟，也不是设备实际忙碌50秒，更不是费用50元。若 B 缺少持续时间，报告只能给已知部分并标为不完整；不得把缺失时长补成0来美化成本。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

基线累计50设备秒；故障暴露时长缺失；迁移缩紧B配额，B任务被拒绝，已分配时间仅10。此时更低的资源时间不意味着方案更优，因为完成的业务变少。price 保持空值，直到给出价格单位、计费周期、空闲成本、预留资源与折扣规则。

### 从平台信号走到可交付报告

画出用户请求→网关准入→租户配额→任务放置→模型服务→结果与证据的链路。业务指标报告合格任务数与延迟；平台指标报告分配/等待/拒绝、节点碎片、实际设备状态；成本按同一时间窗归集。配额控制不等于安全隔离，资源已分配不等于算子正在执行，设备利用率不等于有效业务吞吐。

独立任务：构造“减少资源却导致更多拒绝”的候选方案，写一份拒绝上线意见；再提出一个有验证计划的改进，例如分桶准入或布局优化。提交包含原始任务记录、统一单位、缺失数据表、环境清单及一页三分钟答辩稿。对追问先给证据，再给局限，最后给下一步区分实验。真实昇腾验收由适配配置提供设备资源键与观测器，课程中的业务分母和判定合同保持稳定。

参考：[Kubernetes Resource Quotas](https://kubernetes.io/docs/concepts/policy/resource-quotas/)，[Google SRE：容量与负载](https://sre.google/sre-book/handling-overload/)。
