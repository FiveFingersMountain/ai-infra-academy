import { Catalog } from "../components/catalog";
import { programs } from "@/lib/academy";
export const metadata={title:"选择你的 AI 工程课程",description:"比较 RAG、AI 工程底座、推理优化、GPU 算力平台课程的先修、项目、周期与参考价格，免费体验真实样课。"};
export default function CoursesPage(){return <><section className="ac-page-hero"><div className="container"><p className="ac-eyebrow">FIND YOUR NEXT CAPABILITY</p><h1>每门课，都通向一个能交付的成果。</h1><p className="ac-muted">按经验选起点，按目标选方向。先看真实内容，再决定投入。</p></div></section><Catalog programs={programs}/></>;}