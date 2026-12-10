import {coursePosition} from "@/lib/architecture";
import {stageFor,domainsFor,domainNumbers,domainNames} from "@/lib/curriculum";
import Image from "next/image";
import {courseVisuals,courseImage} from "@/lib/course-visuals";
import Link from "next/link";
import { faqs, priceLabel, programUnits, type Program } from "@/lib/academy";
export function CourseArt({ color, label, sku }: { color: string; label?: string; sku?: string }) {
 const visual=sku?courseVisuals[sku]:undefined;
 return <div className={`ac-course-art ac-${color} cx-course-overview`}><div className="cx-course-image"><Image src={courseImage(sku??"u2")} alt={visual?.alt??"AI 工程系统概览"} fill sizes="(max-width: 600px) 92vw, (max-width: 1000px) 46vw, 400px"/><span className="cx-course-image-label">{label??"ENGINEERING LAB"}</span></div>{visual&&<div className="cx-course-flow" aria-label="课程关键链路">{visual.flow.map((step,i)=><span key={step}>{i>0&&<b aria-hidden="true">→</b>}{step}</span>)}</div>}</div>;
}
export function ProgramCard({ program: p }: { program: Program }) {
  if(p.sku==="fieldguide") return <article className="ac-program-card ac-amber"><Link href="/fieldguide" tabIndex={-1} aria-hidden="true"><CourseArt color="amber" label="277 PAGES / ENGINEERING NOTES" sku={p.sku}/></Link><div className="ac-program-content"><div className="ac-card-meta"><span>图解自学资料</span><span>3 份 PDF · 277 页</span></div><h3><Link href="/fieldguide">{p.title}</Link></h3><p className="cx-course-headline">{courseVisuals[p.sku].headline}</p><p className="cx-course-description">{courseVisuals[p.sku].description}</p><div className="ac-card-outcome"><span>完整交付</span>工作手册 + 38 参数图谱 + 全流程速查图</div><div className="ac-card-bottom"><div><strong>¥99</strong><small>整包价</small></div><Link href="/fieldguide" className="ac-card-link">看真实内页 →</Link></div></div></article>;
  const vis=courseVisuals[p.sku];
  return <article className={`ac-program-card ac-${p.color}`}><Link href={`/courses/${p.slug}`} tabIndex={-1} aria-hidden="true"><CourseArt color={p.color} label={p.kicker} sku={p.sku} /></Link><div className="ac-program-content"><div className="cm-card-position"><Link href={coursePosition(p).href}>{coursePosition(p).label} ↗</Link></div><div className="ac-card-meta"><span>{p.level} · {p.weeks}</span><span>{programUnits(p).length} 节图文</span></div><h3><Link href={`/courses/${p.slug}`}>{p.title}</Link></h3><p className="cx-course-headline">{vis.headline}</p><p className="cx-course-description">{vis.description}</p><div className="ac-card-outcome"><span>最终带走</span>{vis.deliverableList?<ul className="ac-deliverable-list">{vis.deliverableList.map(d=><li key={d}>{d}</li>)}</ul>:vis.deliverable}</div><div className="ac-card-bottom"><div><strong>{priceLabel(p)}</strong>{p.priceCents > 0 && p.sku !== "b1" && <small>{p.priceHigh !== p.priceCents/100 ? "参考起价" : "参考价"}</small>}</div><Link href={`/courses/${p.slug}`} className="ac-card-link">查看课程 →</Link></div></div></article>;
}
export function FAQ() {
  return <section className="ac-section ac-faq container" id="faq"><div><p className="ac-eyebrow">BEFORE YOU START</p><h2>认真做选择，<br />安心开始学。</h2><p className="ac-muted">先看内容，再决定投入。</p><Link href="/courses" className="ac-text-link">比较课程 →</Link></div><div>{faqs.map(([q,a]) => <details key={q}><summary>{q}<span aria-hidden="true">+</span></summary><p>{a}</p></details>)}</div></section>;
}
