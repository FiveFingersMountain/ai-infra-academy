import Link from "next/link";
import {engineeringLabs} from "@/lib/engineering-labs";
import {architectureLayers} from "@/lib/architecture";
import {ArchitectureLessons} from "../components/architecture";
import {Architecture3DTower} from "../components/architecture-3d";
import {GuidedPath} from "../components/guided-path";
export const metadata={title:"专业级 · 六层 AI 工程地图",description:"按底层硬件、算子、推理框架、训练框架、Agent 平台与应用组织已有课程和实训专题。"};
export default function CurriculumPage(){return <div className="ax-page"><section className="container ax-page-heading"><p className="ax-overline">专业级 · 工程路线</p><h1>六层 AI 工程地图</h1><p className="ax-lead">从底层硬件走到应用，按技术职责选择专业课、专题与实训。</p><Link href="/courses" className="paths-link">← 返回入门、应用和专业级课程</Link></section><div className="container"><Architecture3DTower/></div><div className="container"><GuidedPath/></div><div className="container ax-curriculum-layout"><nav className="ax-layer-nav" aria-label="六层课程导航">{architectureLayers.map((l,i)=><Link key={l.id} href={`#${l.id}`}><span>0{i+1}</span>{l.title}</Link>)}<Link href="#start">入门建议</Link></nav><ArchitectureLessons/></div><EngineeringLabs/><section className="container ax-section" id="start"><div className="ax-section-title"><div><p className="ax-overline">选择你的起点</p><h2>先学哪一层，由你来定。</h2></div></div><div className="ax-start-grid"><article><span>刚开始接触 AI</span><h3>先做一个小作品</h3><p>用 WorkBuddy 入门课程体验 AI 工具，再通过 AI 工程入门补齐代码、容器与部署基础。</p><Link href="/workbuddy">从入门课开始 ↗</Link></article><article><span>已经会写代码</span><h3>围绕问题选一层</h3><p>服务慢，选推理框架；多卡任务难排查，选训练框架；想做知识库，选应用。</p><Link href="/courses#professional">按层筛选课程 ↗</Link></article><article><span>准备深入工程实践</span><h3>用项目连接各层</h3><p>选一个贯穿项目，结合性能分析、监控、评测与交付，验证自己的工程判断。</p><Link href="/projects">看项目与验收 ↗</Link></article></div><p className="ax-footnote">架构层次用于组织知识，各层可以按需学习；训练与推理服务对应不同工作流。已有专题按原课程权限访问。</p></section><span id="paths"/><span id="course-index"/></div>;}
function EngineeringLabs() {
  return <section className="container ax-section" id="engineering-labs">
    <div className="ax-section-title"><h2>独立工程实训</h2></div>
    <div className="ax-start-grid">
      {engineeringLabs.map((lab) => <article key={lab.slug}>
        <h3>{lab.title}</h3>
        <p>{lab.description}</p>
        <Link href={`/engineering-labs/${lab.slug}`}>实验步骤与代码 ↗</Link>
      </article>)}
    </div>
  </section>;
}
