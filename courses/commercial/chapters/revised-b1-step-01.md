
## 独立交付实训：把企业痛点变成有边界的试点

客户说“AI服务慢且成本高”，先询问慢在哪个任务、哪些用户、什么时段、成功与失败如何计量，成本包含设备预留还是实际消耗。没有原始记录时先做诊断，不承诺统一百分比收益。企业案例为教学构造，不暗示真实客户、厂商认证或已发生的项目业绩。

将试点拆为应用质量、推理效率、平台可靠性三条track，按症状选择主线与依赖。应用质量差不能只靠加卡修复；设备利用率低也不必然说明调度错误。为需求合同写输入、输出、质量门槛、期限、负责人、范围与数据授权，未知项列为待确认。

```bash
python run_chapter.py --case baseline --out evidence-baseline
python run_chapter.py --case fault --out evidence-fault
python run_chapter.py --case transfer --out evidence-transfer
```

基线六字段齐全；故障缺少质量与负责人；迁移更换业务输入却没有授权说明。程序只执行显式规则，不能自动完成法律、隐私或商业评审。production_approved=false表示不能将清单通过视作客户正式批准。

独立任务：给“部署一个企业问答助手”列出范围内、范围外、待确认各三项；选择一个两周可观察的最小试点。明确资料版本、脱敏方式、访问边界、质量题集和回滚负责人。昇腾环境尚未提供时，阶段产物可包括架构、协议与CPU方法验证，硬件性能与生产SLA保留待验。

参考：[NASA Systems Engineering Handbook](https://www.nasa.gov/reference/systems-engineering-handbook/)。
