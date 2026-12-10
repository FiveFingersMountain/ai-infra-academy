import Link from "next/link";
import {programs} from "@/lib/academy";
import {ArchitectureOverview,ArchitectureCourseCard} from "./components/architecture";
import {StudyAdvisor} from "./components/study-advisor";
import {InstructorStrip} from "./components/project-origin";
import {QuickDiagnosis} from "./components/quick-diagnosis";
import {ReviewQueue} from "./components/review-queue";
import {PracticeBand} from "./components/practice-band";
import {FAQ} from "./components/academy";
import wb from "@/content/workbuddy.json";
export default function HomePage(){
 return <div className="ax-page lp-home">
   <section className="container ax-hero">
     <div className="lp-hero-copy"><p className="ax-overline"><span className="lp-status-dot"/>面向真实问题的 AI 工程学习</p>
       <h1>把 AI 知识，<br/>变成<span>能交付的作品。</span></h1>
       <p className="ax-lead">从底层硬件到 Agent 与应用，沿着清晰的课程地图，<br className="ax-desktop-break"/>读懂原理、动手实验，做出自己的工程项目。</p>
       <div className="ax-actions"><Link href="/courses" className="btn btn-primary">探索全部课程 <span aria-hidden="true">↗</span></Link><Link href="#find-your-course" className="btn btn-ghost">找到我的起点 →</Link></div>
       <ul className="lp-hero-proof"><li>真实图文课件</li><li>可运行的起步实验</li><li>明确的项目验收</li></ul>
     </div>
     <div className="ax-hero-map"><div className="ax-map-caption"><div><span className="lp-label">YOUR AI LEARNING MAP</span><h2>一套系统，六层能力</h2></div><span className="lp-map-tag">按需选择起点</span></div><ArchitectureOverview/><p className="lp-map-note">每一层，都能找到对应的课件与实践任务。<Link href="/curriculum">查看完整地图 ↗</Link></p></div>
   </section>
   <section className="lp-free-strip"><div className="container ax-free-entry"><div><span className="lp-label">免费开始 · 3 天实践</span><h2>{wb.title}</h2><p>用周报、数据表和汇报 PPT，体验 AI 如何帮你完成真实工作。</p></div><Link href="/workbuddy" className="btn btn-ghost">进入免费课 →</Link></div></section>
   <PracticeBand/>
   <section className="container ax-section" id="popular-courses"><div className="ax-section-title"><div><p className="ax-overline">围绕一个问题，练成一项能力</p><h2>从这几门课开始探索</h2></div><Link href="/courses" className="ac-text-link">全部课程 ↗</Link></div><div className="ax-course-grid">{["u2","p1","p4","rag"].map(sku=><ArchitectureCourseCard key={sku} program={programs.find(p=>p.sku===sku)!}/>)}</div></section>
   <StudyAdvisor/>
   <div className="container jg-strip-wrap"><InstructorStrip/></div>
   <section className="container qd-wrap" id="quick-diagnosis"><div className="ax-section-title"><div><p className="ax-overline">先诊断，再开始</p><h2>3 分钟做题，找到第一个该补的缺口。</h2></div><Link href="/assessment" className="ac-text-link">完整能力测评 ↗</Link></div><div className="qd-grid"><QuickDiagnosis/><ReviewQueue/></div></section>
   <section className="container lp-learning-loop"><div className="ax-section-title"><div><p className="ax-overline">每一节课，都有下一步行动</p><h2>学进去，也能用出来。</h2></div><Link href="/courses#samples" className="ac-text-link">打开真实样课 ↗</Link></div><ol>{[["01","看懂原理","用系统地图与算例，解释为什么。"],["02","动手验证","运行起步实验，保留输入、版本与结果。"],["03","对照复盘","用自测和失败分析，找到理解中的缺口。"],["04","交付作品","整理项目与证据，说明方案的取舍。"]].map(([n,title,description])=><li key={n}><span>{n}</span><h3>{title}</h3><p>{description}</p></li>)}</ol></section>
   <FAQ/>
 </div>;
}