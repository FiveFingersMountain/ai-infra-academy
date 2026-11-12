"""Generate the current course facts from the same reviewed catalog as the site."""
import json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
pack=json.loads((ROOT/"server/content/academy.json").read_text(encoding="utf-8"))
head="""# AI Infra Academy · 课程体系 v2

版本：2026.11。面向在职工程师与有编程基础的大学生，以理解、复现、分析和工程交付组织学习。

## 事实源与交付

- 结构化课程目录：`server/content/academy.json`。完整正文：`server/content/lessons/`。
- 网站元数据与公开样课由 `scripts/sync_coursepack.py` 生成；付费正文不进入公共前端。
- 本表为参考定价；已存在数据库课程的结算价格与上下架状态由运营控制，导入保留它们。
- 当前交付为图文、实验说明、代码起始包和 PDF。周期为学习建议，不能据此声称已经提供同等时长的录播、直播、人工批改或 GPU。
- 学习目标→可观察任务→评分标准→示范→独立练习→自检反馈→迁移挑战；参考 CMU 对齐原则、Bloom 目标分类、提取练习与完整项目生命周期。
- 师资信息来自站点所有者：具备华为昇腾生态使能经验，多名退休资深工程师与架构师参与。无厂商授权或认证承诺。

## 产品与路径

| SKU | 产品 | 建议周期 | 参考价格 | 交付 |
|---|---|---|---:|---|
"""
rows=[]
for c in pack["courses"]:
    price="定制报价" if c["sku"]=="b1" else "免费" if not c["priceCents"] else f"¥{c['priceCents']/100:g}"
    rows.append(f"| {c['sku']} | {c['title']} | {c['weeks']} | {price} | {c['delivery']} |")
body="\n".join(rows)+"""

## 选课顺序

1. 免费岗位地图和样课：了解方向，校准先修。
2. ¥99 图解手册：277 页 / 三份 PDF / 三页真实内页预览，建立系统地图。
3. RAG 应用或工程底座：完成可运行、可部署、可评测的基础作品。
4. 推理专题或 GPU 平台：按已有经验深入一个工程方向。
5. 系统设计、作品集与训练/RL：凭项目和先修评估选择进阶。

## 评估与边界

实验保留版本、输入、基线、原始记录与失败；性能、成本、质量和可靠性共同判断。CPU 起始代码已运行自动检查；GPU/Ascend、多卡通信与真实云环境需另行实测。模拟数据必须标为模拟，不得改写成学员成绩。

参考依据与原始链接见网站 `/methodology#references`。US 平台参考其课程呈现方式，不声称官方合作或教学效果等同。
`courses/*.md` 中的完整讲义与学习安排通过 `sync_course_sources.py` 接入正式图文课节；涉及价格和人工服务承诺仍以当前目录与实际订单为准。
"""
(ROOT/"CURRICULUM.md").write_text(head+body,encoding="utf-8")
print(f"Updated curriculum facts: {len(pack['courses'])} products / {len(pack['units'])} unique text units.")
