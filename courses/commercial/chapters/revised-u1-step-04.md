
## 独立交付实训：八周准备计划怎样接受真实反馈

第一周做起点诊断与任务合同；第二到四周完成一个可运行闭环；第五到六周做一次受控优化或可靠性改进；第七周同伴复现；第八周进行带反例的答辩。周期是教学计划示例，实际根据每周工时、反馈和资源调整，不保证八周获得工作。

每个里程碑必须有可验收产物：输入和版本、执行命令、原始输出、失败复盘、迁移记录。将每日小行动放到固定触发场景，周末根据错误选择下一次练习；不要把打卡和观看时长当成能力。刻意练习应针对具体短板，拿到反馈后再次尝试。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

基线依赖完整且预算足够；故障出现循环依赖；迁移减少预算，要求主动改范围。schedulable与fits_budget分别看，工时估计还需用实际记录修正。自动通过计划检查不代表未来执行成功。

独立任务：用一次未见故障替代熟悉演示，请同伴记录你用了哪些提示。复盘要给下一次可操作练习，而非笼统写“加强基础”。简历、作品README和答辩对同一结果使用一致数字与来源。接入真实昇腾后新建环境里程碑、保存真实输出与局限；未完成项始终可见。验收者应能判断你已独立掌握什么、仍依赖什么帮助。

参考：[CMU：目标、活动与评价对齐](https://www.cmu.edu/teaching/assessment/basics/alignment.html)。
