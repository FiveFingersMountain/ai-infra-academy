import Link from "next/link";
import Image from "next/image";
import {CurriculumHero} from "./components/curriculum-experience";
import {LearningEngine} from "./components/learning-engine";
import { featuredPrograms, programs, units, previewHref } from "@/lib/academy";
import wb from "@/content/workbuddy.json";
import { ProgramCard, FAQ } from "./components/academy";
import { PathFinder } from "./components/path-finder";
import {CurriculumOrientation} from "./components/curriculum-map";

const technologyCourses = [
  {name:"Python",detail:"工程底座",slug:"u2-foundation-camp"},
  {name:"PyTorch",detail:"训练与后训练",slug:"p4-training-rl-infra"},
  {name:"vLLM / SGLang",detail:"推理性能优化",slug:"p1-inference-specialty"},
  {name:"Kubernetes",detail:"GPU 算力平台",slug:"p3-platform-system"},
  {name:"RAG / Agent",detail:"知识库应用与评测",slug:"rag-production"},
  {name:"Observability",detail:"监控与故障定位",slug:"p2-inference-system"},
];

export default function HomePage() {
  const rag = programs.find((p) => p.sku === "rag")!;
  return <div className="ac-home">
    <CurriculumHero />
    <CurriculumOrientation compact/>
    <PathFinder />
    <nav className="ac-tech-strip" aria-label="按技术找课程"><div className="container"><div className="ac-tech-strip-intro"><strong>按技术找课程</strong><small>点击进入学习路径</small></div>{technologyCourses.map((tech) => <Link key={tech.name} href={`/courses/${tech.slug}`} aria-label={`${tech.name}：${tech.detail}，查看课程`}><b>{tech.name}</b><small>{tech.detail} <i aria-hidden="true">↗</i></small></Link>)}</div></nav>
    <section className="wb-free-band container" style={{marginTop:30}}><div className="wb-free-band-main"><p className="ac-eyebrow">FREE COURSE · 免费引流课 · 无需登录</p><h3>{wb.title}</h3><p>{wb.subtitle} 12 节讲义、12 个办公场景、5 类模板，全部免费下载。</p><div className="wb-free-band-stats">{wb.stats.slice(0,3).map(s=><div key={s.v}><b>{s.k}</b><span>{s.v}</span></div>)}</div><div className="wb-free-band-cta"><Link href="/workbuddy" className="btn btn-primary">进入免费课 ↗</Link><a href={wb.download.zip} className="btn btn-ghost" download>下载讲义包 ↓</a></div></div><div className="wb-free-band-visual" aria-hidden="true"><b>🤖</b><span>FREE · 3 DAYS · WORKBUDDY</span></div></section>
    <section className="container ac-guide-entry"><div className="cx-guide-entry-art"><Image src="/images/courses/fieldguide.png" alt="模型、推理参数与工程手册相连接的系统概览" fill sizes="(max-width: 600px) 90vw, 180px"/><span>277 PAGES / 3 PDFs</span></div><div><p className="ac-eyebrow">¥99 / 先把知识框架搭起来</p><h2>从一套图解，走进 AI 工程。</h2><p>模型架构、38 个推理参数与昇腾调优。三份学习手册，先看真实内页，再决定是否带走。</p><Link href="/fieldguide" className="ac-text-link">翻开内页，了解 ¥99 完整资料包 ↗</Link></div></section>
    <section className="ac-section container" id="programs">
      <div className="ac-section-top"><div><p className="ac-eyebrow">CHOOSE YOUR NEXT CAPABILITY</p><h2>学一门课，解决一类真实问题。</h2><p className="ac-muted">先补共同基础，再按应用、推理、平台、训练选择一个方向。完整目录按阶段展示。</p></div><Link href="/courses" className="ac-text-link">比较全部课程 ↗</Link></div>
      <div className="ac-program-grid">{programs.filter(p=>["u2","p1","p3"].includes(p.sku)).map((p) => <ProgramCard key={p.slug} program={p} />)}</div>
      <Link href={`/courses/${rag.slug}`} className="ac-rag-entry"><div className="cx-rag-entry-art"><Image src="/images/courses/rag.png" alt="文档、检索与引用生成连接的 RAG 系统" fill sizes="100px"/></div><span className="ac-free-label">应用工程入口</span><div><strong>想先做出第一个 AI 应用？从 RAG 开始。</strong><p>已有 13 节图文与 5 份配套代码，从最小原型到检索、引用与评测。</p></div><span className="ac-text-link">查看课程 →</span></Link>
    </section>
    <LearningEngine />
    <section className="ac-section container ac-evidence">
      <div><p className="ac-eyebrow">THE WORK SPEAKS FOR ITSELF</p><h2>你带走的，<br />是一份能被追问的作品。</h2><p className="ac-muted">用可检查的交付物，说明你理解了什么、验证了什么、还有哪些局限。</p><Link href="/projects" className="ac-text-link">查看项目要求与评分方式 ↗</Link></div>
      <div className="ac-delivery-sheet"><div className="ac-sheet-header"><span>FINAL DELIVERY / 工程交付包</span><span className="ac-free-label">公开验收标准</span></div>{[["01","可复现的代码与环境","README · 依赖版本 · 模型与数据版本"],["02","有对照的实验与原始数据","基线 · 单变量实验 · 失败与局限"],["03","容量、成本与运行手册","统计窗口 · 成本口径 · 恢复与回滚"],["04","十分钟架构答辩","问题 · 证据 · 备选方案 · 工程取舍"]].map(([n,t,d]) => <div className="ac-delivery-row" key={n}><span>{n}</span><div><h3>{t}</h3><p>{d}</p></div><span aria-hidden="true">↗</span></div>)}</div>
    </section>
    <section className="ac-section container ac-faculty"><div><p className="ac-eyebrow">ENGINEERING EXPERIENCE, SHARED CLEARLY</p><h2>来自工程现场的视角，<br />讲清方案背后的取舍。</h2><p className="ac-muted">团队具备华为昇腾生态使能经验，由资深工程师与架构师参与教研。把模型适配、系统交付与问题定位的经验，转化成有步骤、可检查的学习任务。</p><Link href="/about" className="ac-text-link">了解教研背景与课程方式 ↗</Link></div><div className="ac-faculty-topics"><span>昇腾生态使能经验</span><span>资深工程师与架构师</span><span>异构算力选型与迁移</span><Link href="/preview/p3-platform-system/heterogeneous-deployment">公开样课：从 CUDA 假设到昇腾适配清单 ↗</Link></div></section>
    <FAQ />
    <section className="ac-final-cta container"><div><p className="ac-eyebrow">START WITH ONE GOOD LESSON</p><h2>下一步，从一次真实的理解开始。</h2><p>现在就能读到 {Object.values(units).filter((u) => u.free).length} 节公开内容。先体验深度，再选择课程。</p></div><Link href="/courses#samples" className="btn btn-primary">挑一节免费样课 ↗</Link></section>
  </div>;
}
