import Link from "next/link";
import instructor from "@/content/instructor.json";
import {ProjectOrigin,EnvironmentValue} from "@/app/components/project-origin";
export const metadata={title:"主讲导师：华为退休资深专家 · 昇腾实际项目经验",description:"把一线项目里的系统设计、昇腾适配、性能分析和交付取舍，拆成能够解释、复现与验收的课程。"};
export default function InstructorsPage(){
 return <div className="ax-page">
  <section className="container ax-page-heading"><p className="ax-overline">FROM FIELD EXPERIENCE TO YOUR PRACTICE</p><h1>把一线项目的手感，<br/>带进你的每一课。</h1><p className="ax-lead">主讲导师是华为退休资深专家，长期在昇腾实际项目中做系统适配、性能分析与工程交付。</p></section>
  <section className="container"><div className="jg-instructor-card">
   <div className="jg-instructor-portrait" aria-hidden="true"><span>工</span></div>
   <div className="jg-instructor-main">
    <p className="ac-eyebrow">LEAD INSTRUCTOR</p>
    <h2>{instructor.displayName}</h2>
    <p className="jg-instructor-role">{instructor.headline} · {instructor.specialty}</p>
    <p className="jg-instructor-bio">{instructor.bio}</p>
    <p className="jg-profile-note">姓名、照片与可公开项目由本人确认后补充；本页为匿名介绍。</p>
   </div>
  </div></section>
  <section className="container ax-section"><div className="ax-section-title"><div><p className="ax-overline">HOW WE TEACH</p><h2>三种带课方式，贯穿所有课程。</h2></div></div>
   <div className="ax-start-grid jg-approach-grid">{instructor.approach.map((a,i)=><article key={a.title}><span>0{i+1}</span><h3>{a.title}</h3><p>{a.body}</p></article>)}</div>
  </section>
  <div className="container"><ProjectOrigin compact/></div>
  <div className="container"><EnvironmentValue compact/></div>
  <section className="container ax-section"><div className="ax-section-title"><div><p className="ax-overline">LEARN FROM REAL DELIVERABLES</p><h2>从真实交付的课程开始。</h2></div></div><div className="ax-actions"><Link href="/courses" className="btn btn-primary">探索全部课程 ↗</Link><Link href="/courses#samples" className="btn btn-ghost">先读免费样课 ↗</Link></div></section>
 </div>;
}
