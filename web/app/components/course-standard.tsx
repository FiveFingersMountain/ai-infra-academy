"use client";
import Image from "next/image";
import Link from "next/link";
import {useState} from "react";
import {courseStandard,standardCourses,standardUnitHref} from "@/lib/course-standard";

export function CourseStandardCard({sku}:{sku:string}){
 const c=courseStandard(sku);if(!c)return null;
 const advancedKit=(c as typeof c&{advancedKit?:string}).advancedKit;
 return <section className="cs-course-card"><Link href={c.practice} className="cs-card-image"><Image unoptimized src={c.image} alt={c.title+"课程工程机制图与主流程"} width={1672} height={941}/></Link><div><p className="ac-eyebrow">PRACTICE → EVIDENCE → DECISION</p><h2>这门课的实战主线与交付。</h2><p>{c.scenario}</p><div className="cs-tags"><span>{c.steps.length} 项分步任务</span><span>3 组故障诊断</span><span>{c.observed.offline==="verified-extracted-kit"?"本机方法与起始包已验证":"方法验证待完成"}</span></div><div className="cs-context-links"><Link className="btn btn-primary" href={c.practice}>查看实训、环境与验收 ↗</Link>{advancedKit&&<a className="btn btn-ghost" href={advancedKit} download>下载课程工具包 ↓</a>}</div></div></section>;
}

export function CourseStandardHeader({sku,task}:{sku:string;task:string}){
 const c=courseStandard(sku);if(!c)return null;
 const step=c.steps.find(s=>s.task===task),showImage=task==="overview"||task==="project";
 return <section className="cs-lesson-context" aria-label="本节与整门课的实践关系"><div><span className="ac-eyebrow">{task==="project"?"PROJECT & ACCEPTANCE":"FOLLOW THE SYSTEM"}</span><Link href={c.practice}>本课实战主线 ↗</Link></div>{showImage&&<figure><a href={c.image} target="_blank" rel="noreferrer"><Image unoptimized src={c.image} alt={c.title+"："+c.flow.join(" → ")} width={1672} height={941}/></a><figcaption>{c.flow.join(" → ")} · 点击原图放大</figcaption></figure>}<p>{step?step.assignment:c.scenario}</p><p className="cs-evidence"><b>要留证据：</b>{step?step.evidence:c.delivery}</p><div className="cs-context-links"><Link href={standardUnitHref(c,c.projectUnit)}>整门课项目与评分 ↗</Link><a href={c.kit} download>下载本课实训包 ↓</a>{c.sku==="p1"&&<Link href="/courses/p1-inference-specialty/lab">已确认的可信压测样板 ↗</Link>}</div><small>{c.truth}</small></section>;
}

export function CourseDiagnostics({sku}:{sku:string}){
 const c=courseStandard(sku),[index,setIndex]=useState(0),[choice,setChoice]=useState<string|null>(null);
 if(!c)return null;const d=c.diagnostics[index];
 return <section className="cs-diagnostics" aria-label="本课故障与决策诊断"><p className="ac-eyebrow">OBSERVE → CHECK → DISPROVE</p><h2>先选择下一项检查，再解释理由。</h2><p className="cs-source-note">构造教学案例。原始题材不代表客户日志、设备实测或学员效果。</p><div className="cs-case-tabs">{c.diagnostics.map((item,i)=><button key={item.title} aria-pressed={index===i} onClick={()=>{setIndex(i);setChoice(null)}}>案例 {i+1} · {item.title}</button>)}</div><article><h3>{d.title}</h3><p>{d.observation}</p><div className="cs-case-options">{d.choices.map(option=><button key={option.id} aria-pressed={choice===option.id} onClick={()=>setChoice(option.id)}>{option.text}</button>)}</div>{choice!==null&&<p className="cs-case-feedback" role="status" data-correct={choice===d.best}>{choice===d.best?"这项检查更能区分当前假设。请说明你还需要哪些证据。":"这项操作尚不能排除关键假设。请检查它是否会掩盖失败、扩大负载或跳过必要证据。"}</p>}<details className="tl-answer"><summary>展开参考推理与反证</summary><p>{d.answer}</p><p><b>反证与下一步：</b>{d.counterfactual}</p></details></article></section>;
}

export function CourseStandardsGrid(){return <section className="container cs-index"><p className="ac-eyebrow">ONE DELIVERY STANDARD, DISTINCT COURSE PROJECTS</p><h2>按课程选择实战主线。</h2><p>每门课围绕自己的项目展开：系统地图、分步任务、故障诊断、原始证据与独立迁移。技术课连接真实环境，规划与评审课核对个人或团队证据。</p><div>{[...standardCourses].sort((a,b)=>a.priority-b.priority).map(c=><article key={c.sku}><Link href={c.practice}><Image unoptimized src={c.image} alt={c.title+"系统图"} width={1672} height={941}/></Link><div><span className="ac-eyebrow">{c.kind==="technical"?"工程实训":"案例与决策实践"}</span><h3><Link href={c.practice}>{c.title} ↗</Link></h3><p>{c.scenario}</p><small>{c.steps.length} 项分步任务 · 3 组诊断 · 独立验收</small></div></article>)}</div></section>;}

export function LegacyCourseContext({slug}:{slug:string}){
 const c=courseStandard(slug);if(!c)return null;
 return <aside className="cs-legacy-context"><strong>把专题接回本课项目</strong><span>{c.flow.join(" → ")}</span><Link href={c.practice}>任务、实验与验收 ↗</Link><Link href={standardUnitHref(c,c.projectUnit)}>项目任务书 ↗</Link></aside>;
}
