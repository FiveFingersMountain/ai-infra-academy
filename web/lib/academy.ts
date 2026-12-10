import data from "@/content/academy.json";
import {presentCourseData} from "./course-names";
export type Program = (typeof data.courses)[number];
export type Unit = { id: string; title: string; minutes: number; free: boolean; objective: string };
export const programs: Program[] = presentCourseData(data.courses);
export const units: Record<string, Unit> = data.units;
export const featuredPrograms = programs.filter((p) => p.featured);
export function findProgram(slug: string) { return programs.find((p) => p.slug === slug); }
export function programUnits(p: Program) { return p.modules.flatMap((m) => m.units.map((id) => units[id])); }
export function previewFor(p: Program) { return programUnits(p).find((u) => u.free); }
export function previewHref(p: Program) { const u = previewFor(p); return u ? `/preview/${p.slug}/${u.id}` : `/courses/${p.slug}`; }
export function priceLabel(p: Program) {
  if (p.priceCents === 0) return "免费";
  if (p.sku === "b1") return "定制报价";
  return `¥${(p.priceCents / 100).toLocaleString("zh-CN")}`;
}
export const faqs = [
  ["我应该先选哪门课？", "会 Python，但还没有完整部署过服务，先选工程底座。已有单卡模型服务经验，选推理优化。熟悉 Kubernetes、负责平台或 SRE，选算力平台。想先完成一个 AI 应用，可以从 RAG 图文课开始。"],
  ["这些课程与免费的文档、视频有什么区别？", "官方文档是必要资料。课程提供的是有顺序的学习路径、贯穿项目、对照实验、常见故障、验收标准与参考分析。你可以先读公开样课，确认这种学习方式是否适合自己。"],
  ["需要自己购买 GPU 吗？", "阅读、方案推演和部分 CPU 实验不需要 GPU，含 CPU 沙箱的课程免费提供、不限时。做推理、多卡或平台实验的图文课随课附赠教学 GPU 额度（教学沙箱，按分钟计费、额度用尽自动暂停，具体额度见课程页「实战环境」区块）；额外用量可联系管理员加购。小班 GPU 型号与额外费用按具体开班说明约定。"],
  ["买到的是录播视频，还是图文课程？", "当前页面可直接体验图文讲义与实验手册。视频、直播、批改和答疑仅在对应班期明确列出时提供；随课附赠的教学沙箱额度与访问期以课程页和订单说明为准。付款前请核对订单中的实际交付范围。"],
  ["学完能找工作或保证性能提升吗？", "课程训练可复现作品、实验分析和工程表达。效果取决于基础、投入与实际环境，不承诺就业、薪资或固定性能提升。结业材料不属于学历或职业资格认证。"],
  ["如何了解价格、班期与退款？", "目录展示课程参考起价；实际结算以订单为准。系统班周期是建议学习安排，小班开班时间、师资、服务内容与退款规则须在对应订单或协议中明确，未确认的信息不作为服务承诺。"],
];
export const references = [
  { name: "项目成果与评审标准", author: "Udacity · 项目式学习呈现", text: "将课程与具体项目、反馈和可观察的成果连接起来，帮助学习者判断课程价值。", practice: "公开任务与评分 rubric；真实人工评审仅在具体班期约定时提供。", url: "https://www.udacity.com/" },
  { name: "目标、评估与教学对齐", author: "Carnegie Mellon · Eberly Center", text: "先定义学完能做什么，再明确用什么成果证明，最后安排内容与练习。", practice: "每个模块公开目标、实验产出与评分标准。", url: "https://www.cmu.edu/teaching/assessment/basics/alignment.html" },
  { name: "从应用到分析与设计", author: "Bloom 修订认知目标分类", text: "用可观察的行为动词组织任务，逐步增加思考与独立完成的要求。", practice: "解释机制 → 复现实验 → 比较方案 → 设计与答辩。", url: "https://www.cmu.edu/teaching/designteach/design/learningobjectives.html" },
  { name: "提取练习与反馈", author: "Pooja K. Agarwal · Retrieval Practice", text: "读完后主动回忆、回答问题并核对反馈，帮助检验自己是否真正理解。", practice: "每节闭卷问题、参考分析与下一次学习前的回顾。", url: "https://www.retrievalpractice.org/why-it-works" },
  { name: "围绕完整系统组织项目", author: "Full Stack Deep Learning", text: "将数据、实验、部署、监控和项目展示放进同一条产品生命周期。", practice: "一个主项目逐步演进，最后提交可复查的工程决策包。", url: "https://fullstackdeeplearning.com/course/2022/" },
  { name: "专题聚焦与动手练习", author: "DeepLearning.AI · Short Courses", text: "围绕明确的技能或概念建立紧凑的实践入口。", practice: "推理专题先解决可测量的问题，再连接系统课程。", url: "https://info.deeplearning.ai/knowledge-base/how-long-will-it-take-me-to-complete-a-short-course" },
];
