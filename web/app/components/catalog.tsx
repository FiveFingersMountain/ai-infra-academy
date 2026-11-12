"use client";
import { useState } from "react";
import Link from "next/link";
import { programUnits, previewHref, type Program } from "@/lib/academy";
import { ProgramCard } from "./academy";
const filters = ["推荐入门", "全部课程", "应用与底座", "推理优化", "平台与训练", "升学与企业"];
export function Catalog({programs}:{programs:Program[]}) {
  const [filter,setFilter] = useState("推荐入门"); const [query,setQuery] = useState("");
  const selected = programs.filter(p => {
    const sku = p.sku;
    const matches = filter === "全部课程" || (filter === "推荐入门" && ["fieldguide","rag","u2","p1","p3"].includes(sku)) || (filter === "应用与底座" && ["fieldguide","rag","u1","u2","u3","u4"].includes(sku)) || (filter === "推理优化" && ["p1","p2"].includes(sku)) || (filter === "平台与训练" && ["p3","p4"].includes(sku)) || (filter === "升学与企业" && ["g1","g2","b1"].includes(sku));
    return matches && `${p.title} ${p.subtitle} ${p.audience} ${p.prerequisite}`.toLowerCase().includes(query.toLowerCase().trim());
  });
  const samplePrograms = programs.filter(p=>["rag","p1","p3","u2","p4","u1"].includes(p.sku));
  return <div className="container"><div className="ac-catalog-controls"><div className="ac-filter-tabs" aria-label="课程方向">{filters.map(f=><button key={f} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{f}</button>)}</div><label className="ac-search"><span aria-hidden="true">⌕</span><input aria-label="搜索课程、技术或适合人群" placeholder="搜索课程、技术或适合人群" value={query} onChange={e=>setQuery(e.target.value)}/></label></div><p className="ac-count" role="status">找到 {selected.length} 门课程 · 周期为建议学习安排，实际交付范围以订单说明为准</p><div className="ac-program-grid ac-catalog-grid">{selected.map(p=><ProgramCard key={p.slug} program={p}/>)}</div>{!selected.length&&<div className="ac-error">没有找到匹配的课程。<button className="btn btn-ghost" onClick={()=>{setFilter("全部课程");setQuery("");}}>清除条件</button></div>}
  <section className="ac-samples" id="samples"><p className="ac-eyebrow">REAL CONTENT, OPEN TO EXPLORE</p><h2>先读一节，感受内容深度。</h2><div className="ac-sample-grid">{samplePrograms.map(p=>{const u=programUnits(p).find(u=>u.free)!;return <Link href={previewHref(p)} key={p.slug} className="ac-sample-card"><span className="ac-free-label">公开样课 · {u.minutes} 分钟阅读</span><h3>{u.title} ↗</h3><p>{u.objective}</p></Link>;})}</div></section>
  <section className="ac-samples" id="compare"><p className="ac-eyebrow">COMPARE BEFORE YOU COMMIT</p><h2>四条主路径，一张表看清。</h2><div className="ac-table-wrap"><table className="ac-comparison"><thead><tr><th>你的起点</th><th>建议课程</th><th>最终作品</th><th>下一步</th></tr></thead><tbody>{programs.filter(p=>["rag","u2","p1","p3"].includes(p.sku)).map(p=><tr key={p.slug}><td>{p.prerequisite}</td><td>{p.title}<br/>{p.weeks}</td><td>{p.project}</td><td><Link href={`/courses/${p.slug}`} className="ac-text-link">看完整大纲 →</Link></td></tr>)}</tbody></table></div></section></div>;
}
