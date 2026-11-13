
## 独立交付实训：2/4/6周是计划窗口，证据决定阶段是否通过

第一个窗口确认授权、环境、需求与基线；第二个窗口完成受控试点、故障与回滚；第三个窗口完成复验、运维交接与范围内验收。窗口长度需双方依据资源与复杂度确认，不因日期到了就自动通过。任何范围变化都记录其对时间、成本与可声称结果的影响。

本节用依赖图表示环境→基线→候选→回滚→交接。每个节点附声明工时，区分串行总投入与理想关键路径下界。团队有更多人不代表所有节点可并行；同一设备、专家与数据审批可能是共享约束，需在实际计划另外安排。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

基线有序可安排；故障验收依赖缺失的安全测试，应报告缺项；迁移增加工时而预算不变，需重排或改范围。程序的schedulable不是交付保证，fits_budget依赖估计，不能当作自动报价工具。

独立作业：为每个里程碑填写输入负责人、产物路径、验收者、阻断条件和Plan B。设备延迟时先完成不依赖硬件的协议、测试题与采集器验证，但不提前签署性能验收。交接必须让运维人员用文档完成启动、观测、失败定位与回滚；只有讲师能操作不算可移交。

参考：[Google SRE：可靠发布](https://sre.google/sre-book/release-engineering/)。
