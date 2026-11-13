import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import previews from "@/content/previews.json";
import { findProgram, programUnits, programs, units } from "@/lib/academy";
import { Markdown } from "@/lib/markdown";
import {LegacyCourseContext} from "@/app/components/course-standard";
import { ReadingTools } from "@/app/components/reading-tools";
type Params={params:Promise<{slug:string;unit:string}>};
export function generateStaticParams(){return programs.flatMap(p=>programUnits(p).filter(u=>u.free).map(u=>({slug:p.slug,unit:u.id})));}
export async function generateMetadata({params}:Params):Promise<Metadata>{const {slug,unit}=await params;const p=findProgram(slug);const u=units[unit];if(!p||!u?.free||!programUnits(p).some(x=>x.id===unit))return {title:"样课未找到"};return {title:`免费样课：${u.title}`,description:u.objective};}
export default function PreviewPage({params}:Params){
  return <Suspense fallback={<div className="container ac-section" role="status">正在打开样课…</div>}><PreviewBody params={params}/></Suspense>;
}
async function PreviewBody({params}:Params){
  const {slug,unit}=await params;const p=findProgram(slug);const u=units[unit];const bodies:Record<string,string>=previews;
  // Membership AND free flag AND exported body are all required. No paid file reads.
  if(!p||!u?.free||!programUnits(p).some(x=>x.id===unit)||!bodies[unit])notFound();
  const next=programUnits(p).filter(x=>x.free).find(x=>x.id!==unit);
  return <div className="container ac-preview-layout"><div className="ac-preview-main"><div className="ac-breadcrumb"><Link href="/courses">课程</Link><span>/</span><Link href={`/courses/${slug}`}>{p.title}</Link><span>/</span><span>公开样课</span></div><header className="ac-preview-header"><span className="ac-free-label">免费图文样课 · 无需登录</span><h1>{u.title}</h1><p>建议阅读与推演 {u.minutes} 分钟 · 实验时间另计 · {u.objective}</p></header>{!bodies[unit].includes("```course-standard")&&!unit.startsWith("p1-lab-")&&<LegacyCourseContext slug={slug}/>}<article className="lesson-article"><Markdown source={bodies[unit]}/><ReadingTools unitId={unit}/></article><div className="ac-preview-next">{next&&<Link href={`/preview/${slug}/${next.id}`} className="btn btn-ghost">再看一节公开内容 →</Link>}<Link href={`/courses/${slug}#syllabus`} className="btn btn-primary">查看这门课的完整路径 ↗</Link></div><div className="ac-learning-callout"><p>读懂这一节只是第一步。完整课程会把这些知识连接到实验、对照、故障和最终项目，让你能独立说明自己的工程决策。</p></div></div><aside className="ac-preview-sidebar"><span className="ac-tiny">YOU ARE EXPLORING</span><h2>{p.title}</h2>{p.modules.map(m=><div key={m.title}><h3>{m.title}</h3>{m.units.map(id=>units[id].free?<Link key={id} href={`/preview/${slug}/${id}`} aria-current={id===unit?"page":undefined}>{units[id].title} <span aria-hidden="true">↗</span></Link>:<span className="ac-locked-unit" key={id}>· {units[id].title}</span>)}</div>)}<Link className="btn btn-primary" href={`/courses/${slug}`}>了解完整课程 →</Link></aside></div>;
}
