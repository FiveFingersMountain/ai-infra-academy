import {Catalog} from "../components/catalog";
import {programs} from "@/lib/academy";
export const metadata={title:"全部 AI 课程",description:"按硬件、算子、推理、训练、Agent 与应用筛选课程，查看先修要求、价格与免费样课。"};
export default function CoursesPage(){return <div className="ax-page"><section className="container ax-page-heading"><p className="ax-overline">COURSE CATALOG</p><h1>找到你想掌握的那一层。</h1><p className="ax-lead">按架构选方向，按基础选起点。先读样课，再决定投入。</p></section><Catalog programs={programs}/></div>;}