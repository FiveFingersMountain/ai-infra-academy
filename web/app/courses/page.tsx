import { Catalog } from "../components/catalog";
import { programs } from "@/lib/academy";
export const metadata={title:"选择你的 AI 工程课程",description:"比较 RAG、AI 工程底座、推理优化、GPU 算力平台课程的先修、项目、周期与参考价格，免费体验真实样课。"};
export default function CoursesPage(){return <><section className="ac-page-hero"><div className="container"><p className="ac-eyebrow">FIND YOUR NEXT CAPABILITY</p><h1>先看学习阶段，再选你的专业方向。</h1><p className="ac-muted">定位与准备、共同基础、方向专修、整合进阶。13 个课程与服务入口按职责归位，待上线课程明确标示。</p></div></section><Catalog programs={programs}/></>;}
