import { directoryBrief } from "@/lib/course-directory";
import { CourseBrief } from "./course-brief";
import {courseProduct} from "@/lib/course-product";
import Link from "next/link";
import {CourseStandardCard} from "./course-standard";
import {TrustworthyLessonCard} from "./trustworthy-lesson-card";
import {CoursePosition} from "./curriculum-map";
import {ProjectOrigin} from "./project-origin";
import {courseVisuals} from "@/lib/course-visuals";
import { getCourse, formatPrice } from "@/lib/api";
import { units, programUnits, previewHref, priceLabel, type Program } from "@/lib/academy";
import { CourseArt } from "./academy";

export async function ProgramDetail({program:p}:{program:Program}) {
  const live = p.sku === "b1" ? null : await getCourse(p.slug);
  const all = programUnits(p);
  const product = courseProduct(p);
  const brief = directoryBrief(`/courses/${p.slug}`);
  const available = Boolean(live && live.chapters.some(ch=>ch.lessons.some(l=>l.has_content||l.has_video)));
  const price = live ? formatPrice(live.price_cents) : priceLabel(p);
  const buyHref = p.consultationOnly ? (p.sku === "b1" ? "/teams#team-contact" : "/about#contact") : live?.price_cents === 0 ? "/assessment" : `/checkout/${p.slug}`;
  const action = p.consultationOnly ? "了解先修与定制安排" : live?.price_cents === 0 ? "开始免费测评" : available ? "确认交付内容并报名 ↗" : "先体验公开样课 ↗";
  const cta = available || p.consultationOnly ? buyHref : previewHref(p);
  return <><section className="ac-page-hero"><div className="container"><div className="ac-breadcrumb"><Link href="/courses#professional">专业级课程</Link><span>/</span><span>{p.title}</span></div><div className={`ac-detail-hero ac-${p.color}`}><div><p className="ac-eyebrow">{p.kicker}</p><h1>{p.title}</h1><h2 className="cx-detail-value">{courseVisuals[p.sku].headline}</h2><p className="ac-muted">{courseVisuals[p.sku].description}</p><div className="ac-detail-facts"><div><span>建议学习周期</span>{p.weeks}</div><div><span>课程结构</span>{p.modules.length} 模块 · {all.length} 节图文</div><div><span>课程难度</span>{p.level}</div></div></div><CourseArt color={p.color} label={p.kicker} sku={p.sku}/></div></div></section>
  {brief && <CourseBrief brief={{ ...brief, method: `${all.length} 节图文 · ${product.reading}阅读估时（实验另计） · ${p.weeks}`, status: available && !p.consultationOnly && live?.price_cents !== 0 ? "可查看购买与交付" : brief.status, review: { label: "查看结业项目", href: "#project" } }} />}
  <nav className="lp-detail-tabs" aria-label="课程详情导航"><div className="container"><Link href="#course-overview">课程概览</Link><Link href="#syllabus">课程目录</Link><Link href="#fit">适合人群与先修</Link><Link href="#project">项目与交付</Link></div></nav>
  <div className="container ac-detail-layout"><div className="ac-detail-main"><CoursePosition program={p}/><CourseStandardCard sku={p.sku}/><ProjectOrigin sku={p.sku} compact/>{p.sku==="p1"&&<TrustworthyLessonCard/>}<section><p className="ac-eyebrow">WHAT YOU WILL BE ABLE TO DO</p><h2>学完后，用这些成果证明能力。</h2><ul className="ac-outcomes">{p.outcomes.map(o=><li key={o}>{o}</li>)}</ul></section><section id="fit"><h2>适合谁，开始前需要什么？</h2><div className="ac-audience"><div><h3>适合人群</h3><p>{p.audience}</p></div><div><h3>先修能力</h3><p>{p.prerequisite}</p></div></div><p className="ac-muted">不确定自己是否准备好？<Link href="/assessment" className="ac-text-link">先做免费测评 →</Link> 短测评仅提供学习建议，进阶课程还需实际项目或先修任务验证。</p></section>
  <section id="syllabus"><p className="ac-eyebrow">A CLEAR PATH, MODULE BY MODULE</p><h2>课程目录：一步步走到完整项目。</h2><p className="ac-muted" style={{marginBottom:22}}>先看目标与全局地图，再沿同一场景拆解核心工作流；结合实验专题验证，最后用总结、自测和项目回到全局。原讲义另列补充参考，阅读估时不含实验。</p>{p.modules.map((m,i)=><details className="ac-module" key={m.title} open={i===0}><summary><div><h3>{m.title}</h3><small>{m.units.length} 节 · {m.units.reduce((n,id)=>n+units[id].minutes,0)} 分钟阅读 · {m.outcome}</small></div><span aria-hidden="true">+</span></summary><div className="ac-module-lessons">{m.units.map((id,j)=>{const u=units[id];const liveLesson=live?.chapters.find(ch=>ch.title===m.title)?.lessons.find(l=>l.title===u.title);return <div className="ac-unit-row" key={id}><span>{String(j+1).padStart(2,"0")}</span><div><h4>{u.title}</h4><p>{u.objective}</p><small>{u.minutes} 分钟阅读 · 图文与练习</small></div>{u.free?<Link href={`/preview/${p.slug}/${id}`}>免费试读 ↗</Link>:liveLesson?<Link href={`/learn/${p.slug}?lesson=${liveLesson.id}`}>进入课节 →</Link>:<small>课程内容</small>}</div>;})}</div></details>)}</section>
  <section id="project"><p className="ac-eyebrow">YOUR FINAL DELIVERY</p><h2>这门课，最终做成什么？</h2><div className="ac-project-brief"><h3>结业项目 / {p.title}</h3><p>{p.project}</p><p>提交代码与版本清单、实验原始数据、报告和局限说明。包含 GPU 的实验应在适用环境中实测；未执行部分需明确标为方案推演。</p><Link href="/projects" className="ac-text-link">查看作品模板与评分标准 →</Link></div></section>
  <section><h2>课程怎样帮你从看懂走到会做？</h2><div className="ac-table-wrap"><table className="ac-comparison"><thead><tr><th>学习环节</th><th>你会做什么</th><th>留下什么证据</th></tr></thead><tbody><tr><td>理解</td><td>分析场景与原理，跟着算例推演</td><td>因果图、概念解释、预算表</td></tr><tr><td>实践</td><td>先复现，再改变一个条件独立完成</td><td>命令、版本、输入与原始结果</td></tr><tr><td>验证</td><td>回答自检题，核对失败与参考分析</td><td>错误分类、对照实验与改进记录</td></tr><tr><td>交付</td><td>整理项目并说明成本、局限和取舍</td><td>报告、Runbook 与架构答辩</td></tr></tbody></table></div><Link href="/methodology" className="ac-text-link" style={{marginTop:20}}>了解这些安排背后的教育原理 →</Link></section>
  <section><p className="ac-eyebrow">HANDS-ON CODE</p><h2>这门课的代码包，下载就能跑。</h2><p className="ac-muted" style={{maxWidth:640}}>每门课都有独立代码汇总页：讲义里的脚本抽成文件、通用起步实验与一键运行命令打包在一起，CPU 可直接跑的部分会自动执行。</p><Link href={`/courses/${p.slug}/code`} className="ac-text-link">查看本课代码清单、下载 zip 并一键运行 →</Link></section></div>
  <aside className="ac-purchase-card"><span className="ac-tiny">INVEST IN YOUR NEXT CAPABILITY</span><div className="ac-course-price">{price}</div><p>{live ? "当前课程结算价格以订单确认为准" : p.sku==="b1" ? "按需求与交付范围报价" : "参考起价，具体服务与开班安排以订单说明为准"}</p><Link href={cta} className="btn btn-primary">{action}</Link><Link href={previewHref(p)} className="btn btn-ghost">先读免费样课</Link><Link href={`/courses/${p.slug}/code`} className="btn btn-ghost">📦 下载代码包 · 一键运行</Link><ul className="ac-purchase-includes"><li>{all.length} 节图文内容</li><li>实验步骤与常见失败分析</li><li>自检题与参考分析</li><li>项目要求与公开验收标准</li></ul><p className="ac-purchase-fine">{p.delivery}。视频、直播、批改、云算力等服务按对应班期另行约定。</p><p className="ac-purchase-fine"><Link href="/purchase-guide">查看购买、访问与服务说明 →</Link></p></aside></div>
  <div className="ac-sticky-buy"><div><strong>{price}</strong><span> · {all.length} 节图文</span></div><Link href={cta} className="btn btn-primary">{p.consultationOnly?"咨询定制":available?"查看购买与交付":"免费试读"} ↗</Link></div></>;
}
