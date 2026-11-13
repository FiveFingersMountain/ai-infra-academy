"use client";
import Link from "next/link";
import Image from "next/image";
import {findProgram} from "@/lib/academy";
import {curriculumStages} from "@/lib/curriculum";
import {courseImage,courseVisuals} from "@/lib/course-visuals";
import {useEffect,useState} from "react";
import {api,type MyCourse,tokenStore,localCoursePreviewEnabled} from "@/lib/client-api";
export default function LearnHome(){
 const [courses,setCourses]=useState<MyCourse[]|null>(null),[error,setError]=useState(""),[localPreview,setLocalPreview]=useState(false);
 useEffect(()=>{let active=true;localCoursePreviewEnabled().then(async enabled=>{if(!active)return;setLocalPreview(enabled);if(!enabled&&!tokenStore.get()){window.location.href="/login";return;}try{const result=await api<MyCourse[]>("/learning/my");if(active)setCourses(result);}catch(e){if(active)setError(e instanceof Error?e.message:"课程加载失败");}});return()=>{active=false;};},[]);
 const render=(course:MyCourse)=>{const p=findProgram(course.slug),pct=course.total_lessons>0?Math.round(course.completed_lessons/course.total_lessons*100):0;return <Link key={course.id} href={`/learn/${course.slug}`} className="course-card"><div className="course-cover cx-learn-cover"><Image src={courseImage(p?.sku??"u2")} alt={courseVisuals[p?.sku??"u2"].alt} fill sizes="(max-width:700px) 90vw, 360px"/></div><div className="course-body"><h3>{course.title}</h3><p>{course.subtitle}</p><div style={{marginTop:8}}><div className="progress-track"><div className="progress-fill" style={{width:`${pct}%`}}/></div><span style={{fontSize:12.5,color:"var(--text-dim)"}}>{localPreview?`共 ${course.total_lessons} 节 · 全部可读`:`${course.completed_lessons}/${course.total_lessons} 节 · ${pct}%`}</span></div></div></Link>;};
 const extra=courses?.filter(c=>!findProgram(c.slug))??[];
 return <div className="container" style={{padding:"48px 24px"}}><h1 style={{fontSize:30,marginBottom:28}}>{localPreview?"本地课程调试 · 全部课程":"我的学习"}</h1><p className="cm-learning-context">按课程体系的阶段排列。进入每门课，先读目标与地图，再沿工作流学习与验收。<Link href="/curriculum">查看完整体系 ↗</Link>　<Link href="/workspaces">我的实战环境（云上实验）↗</Link></p>{error&&<p className="form-error">{error}</p>}{courses===null&&!error&&<p className="empty-hint">加载中…</p>}{courses?.length===0&&<div className="empty-hint">还没有课程，<Link href="/courses" className="see-all">按路径选课 →</Link></div>}{curriculumStages.map(stage=>{const list=(courses??[]).filter(c=>stage.skus.includes(findProgram(c.slug)?.sku??"")).sort((a,b)=>stage.skus.indexOf(findProgram(a.slug)!.sku)-stage.skus.indexOf(findProgram(b.slug)!.sku));return list.length?<section key={stage.id} className="cm-learn-stage"><header><span>{stage.number}</span><h2>{stage.title}</h2><Link href={`/courses#stage-${stage.id}`}>阶段说明 ↗</Link></header><div className="course-grid">{list.map(render)}</div></section>:null;})}{extra.length>0&&<section className="cm-learn-stage"><h2>其他已购课程</h2><div className="course-grid">{extra.map(render)}</div></section>}</div>;
}
