
## 独立交付实训：验收把技术、质量与运维分别签清楚

技术验收包含受支持版本、接口、容量与失败行为；业务质量验收包含可回答、拒答、越权与关键事实；运维验收包含监控、告警、备份、回滚、权限与交接。某一项性能通过不能抵消数据越权，也不能用材料齐全替代真实执行。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

本节实际验证原始结果、质量记录、回滚说明与环境清单。基线文件完整且哈希一致；故障删除回滚证据，应判待补证；迁移修改质量结果后摘要不符，应重新审查。程序只检查证据完整性，authenticity_proven与hardware_acceptance均为false，不替代客户验收人核实内容。

### 三个决策问题

门槛在看到结果前是否已冻结？每项结论能否找到同一环境与时间窗的原始数据？出现范围外输入或关键依赖失败时，系统与责任人怎样处理？任一问题无答案就明确待补证，不用“基本通过”掩盖严重未知。质量与性能结果分别标记构造输入、CPU执行或真实设备实测。

独立任务：写一页有条件验收建议，列出已完成、阻断、后续项与负责人；主动加入一条会拒绝上线的安全或质量失败。具体商业条款与生产SLA由实际合同和双方授权决定，课程不自动生成承诺。昇腾环境后续接入时按同一合同重新执行硬件项，保留原记录，不能把教学阶段的通过清单改名为设备验收单。

参考：[Google SRE：服务等级目标](https://sre.google/sre-book/service-level-objectives/)。
