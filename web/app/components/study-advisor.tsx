"use client";
import {useState} from "react";
import Link from "next/link";
import {programs,previewHref} from "@/lib/academy";
import {architectureLayers} from "@/lib/architecture";
import {recommendCourse,type StudyGoal} from "@/lib/course-product";
export function StudyAdvisor(){
  const [goal,setGoal]=useState<StudyGoal>("applications");
  const [experience,setExperience]=useState<"new"|"developer"|"experienced">("developer");
  const advice=recommendCourse(goal,experience),course=programs.find(p=>p.sku===advice.sku)!;
  return <section className="container lp-advisor" id="find-your-course" aria-labelledby="advisor-title">
    <div><p className="ax-overline">从你现在的位置出发</p><h2 id="advisor-title">下一步学什么，<br/>先看你想做什么。</h2><p>选一个目标和当前基础，找到合适的起点。</p></div>
    <div className="lp-advisor-form">
      <div className="lp-advisor-fields"><label>我想掌握<select value={goal} onChange={e=>setGoal(e.target.value as StudyGoal)}>{architectureLayers.map(l=><option key={l.id} value={l.id}>{l.title} · {l.heading}</option>)}</select></label>
      <label>我现在的基础<select value={experience} onChange={e=>setExperience(e.target.value as typeof experience)}><option value="new">刚开始，还没有编程基础</option><option value="developer">会写 Python，想补齐工程能力</option><option value="experienced">做过部署或训练，想深入专项</option></select></label></div>
      <div className="lp-advice" aria-live="polite"><span className="lp-label">建议起点</span><h3>{course.title}</h3><p>{advice.reason}</p><small>{advice.prep}</small><div className="lp-inline-actions"><Link className="ac-text-link" href={`/courses/${course.slug}`}>了解课程 ↗</Link><Link className="ac-text-link" href={previewHref(course)}>免费读一节 ↗</Link></div></div>
    </div>
  </section>;
}