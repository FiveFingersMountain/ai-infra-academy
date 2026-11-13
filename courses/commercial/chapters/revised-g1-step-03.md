
## 独立交付实训：比较两条路径时保持同一时间预算

路径A先做应用闭环，路径B先补数学与模型基础。两者可在未来相交，当前比较应固定一个时间窗和目标。不能把A的两周入门作品与B的一年研究能力放在同一表格中比较。写出每条路径的先修、投入、产物、反馈方式和放弃成本。

教学方案A包含终端2小时、数据整理3小时、问答4小时、复盘1小时，共10小时；B包含数学4小时、编程4小时、模型实验4小时、复盘2小时，共14小时。只有12小时预算时，A能放进预算，B需要减范围或延长周期。A不因此“更高级”，B也不因此“不适合”。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

基线检查A计划；故障检查B超预算；迁移给B增加预算再核对。程序计算声明工时与依赖，不判断教育质量。critical_path_hours是无限并行资源的依赖下界，不是一个人实际完成时间；个人安排用serial_hours并留休息与复盘。

独立作业：提出第三条混合路径，明确删掉了什么、保留了什么。每条路径都设计一个能失败的验收任务，避免用“看完视频”当能力。参考答案应承认工时估计可能偏差，第一周后按实际记录调整，不能把估计当承诺。设备预算受限时优先完成CPU可行的基础与流程，NPU专项作为另一个可替换阶段，不需要为了试做先采购服务器。

参考：[CMU：目标、活动与评价对齐](https://www.cmu.edu/teaching/assessment/basics/alignment.html)。
