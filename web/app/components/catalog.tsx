"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {programUnits,previewHref,priceLabel,type Program} from "@/lib/academy";
import {architectureLayers,preparationSkus,resourceSkus} from "@/lib/architecture";
import {courseProduct,levelLabels,productLevel} from "@/lib/course-product";
import {ArchitectureCourseCard} from "./architecture";
const filters=[{id:"all",title:"全部"},...architectureLayers.map(l=>({id:l.id,title:l.title})),{id:"preparation",title:"入门与选课"},{id:"resources",title:"资料与企业服务"}];
export function Catalog({programs}:{programs:Program[]}){
 const [filter,setFilter]=useState("all"),[query,setQuery]=useState(""),[level,setLevel]=useState("all"),[sort,setSort]=useState("recommended");
 const [ready,setReady]=useState(false),[comparison,setComparison]=useState<string[]>([]),[message,setMessage]=useState("");
 useEffect(()=>{
   const read=()=>{const params=new URLSearchParams(window.location.search);setFilter(filters.some(f=>f.id===params.get("layer"))?params.get("layer")!:"all");setQuery(params.get("q")??"");setLevel(["beginner","practice","advanced"].includes(params.get("level")??"")?params.get("level")!:"all");setSort(["price","reading"].includes(params.get("sort")??"")?params.get("sort")!:"recommended");setReady(true);};
   read();window.addEventListener("popstate",read);return()=>window.removeEventListener("popstate",read);
 },[]);
 useEffect(()=>{if(!ready)return;const params=new URLSearchParams(window.location.search);for(const [key,value,empty] of [["layer",filter,"all"],["q",query,""],["level",level,"all"],["sort",sort,"recommended"]]){if(value===empty)params.delete(key);else params.set(key,value);}const search=params.toString();window.history.replaceState(window.history.state,"",window.location.pathname+(search?`?${search}`:"")+window.location.hash);},[filter,query,level,sort,ready]);
 const layer=architectureLayers.find(l=>l.id===filter);
 const skus=filter==="preparation"?preparationSkus:filter==="resources"?resourceSkus:layer?[...new Set([...layer.courses,...layer.lessons.map(l=>l.sku)])]:programs.map(p=>p.sku);
 const order=[...architectureLayers.flatMap(l=>l.courses),...preparationSkus,...resourceSkus];
 const list=programs.filter(p=>skus.includes(p.sku)&&(level==="all"||productLevel(p)===level)&&`${p.title} ${p.subtitle} ${p.audience} ${p.prerequisite} ${programUnits(p).map(u=>u.title).join(" ")}`.toLowerCase().includes(query.toLowerCase().trim())).sort((a,b)=>sort==="price"?a.priceCents-b.priceCents:sort==="reading"?courseProduct(a).minutes-courseProduct(b).minutes:order.indexOf(a.sku)-order.indexOf(b.sku));
 const compared=comparison.map(sku=>programs.find(p=>p.sku===sku)!);
 function toggle(sku:string){if(comparison.includes(sku)){setComparison(comparison.filter(s=>s!==sku));setMessage("");}else if(comparison.length<3){setComparison([...comparison,sku]);setMessage("");}else setMessage("最多对比 3 门，请先取消一门。");}
 function reset(){setFilter("all");setQuery("");setLevel("all");setSort("recommended");}
 return <div className="container ax-catalog">
   <div className="lp-catalog-free"><div><span className="lp-label">第一次接触 AI？</span><p>从 WorkBuddy 免费课开始，先完成一个小任务。</p></div><Link href="/workbuddy">进入免费课 ↗</Link></div>
   <div className="ax-catalog-toolbar"><div className="ax-filters" aria-label="按架构层筛选">{filters.map(f=><button key={f.id} aria-pressed={filter===f.id} onClick={()=>setFilter(f.id)}>{f.title}</button>)}</div>
   <div className="lp-catalog-inputs"><label className="ax-search"><span aria-hidden="true">⌕</span><input aria-label="搜索课程或技术" placeholder="搜索课程、技术或章节" value={query} onChange={e=>setQuery(e.target.value)}/></label><label className="lp-select">难度<select aria-label="课程难度" value={level} onChange={e=>setLevel(e.target.value)}><option value="all">全部难度</option>{Object.entries(levelLabels).map(([id,title])=><option key={id} value={id}>{title}</option>)}</select></label><label className="lp-select">排序<select aria-label="课程排序" value={sort} onChange={e=>setSort(e.target.value)}><option value="recommended">推荐顺序</option><option value="price">价格从低到高</option><option value="reading">阅读估时从短到长</option></select></label></div></div>
   {layer&&<div className="ax-filter-context"><strong>{layer.heading}</strong><p>{layer.gap??layer.description}</p><Link href={`/curriculum#${layer.id}`}>查看本层课件与学习顺序 ↗</Link></div>}
   <div className="lp-results-heading"><p className="ax-count" role="status">{list.length} 个课程 / 服务入口{layer?" · 含本层相关专题":""}</p><span>勾选课程，可对比先修与成果</span></div>
   <div className="ax-course-grid">{list.map(p=><ArchitectureCourseCard key={p.slug} program={p} compareSelected={comparison.includes(p.sku)} onCompareToggle={()=>toggle(p.sku)}/>)}</div>
   {!list.length&&<div className="ax-empty"><h2>暂时没有匹配的课程</h2><p>试试其他关键词，或放宽架构与难度条件。</p><button className="btn btn-ghost" onClick={reset}>清除筛选</button></div>}
   {comparison.length>0&&<section className="lp-comparison" aria-labelledby="compare-title"><div className="ax-section-title"><div><p className="ax-overline">把差异看清楚，再做选择</p><h2 id="compare-title">课程对比 · {comparison.length} / 3</h2></div><button className="btn btn-ghost" onClick={()=>{setComparison([]);setMessage("");}}>清空对比</button></div><p role="status">{message}</p><div className="ac-table-wrap"><table><caption className="sr-only">所选课程的价格、先修与项目对比</caption><thead><tr><th scope="col">比较项目</th>{compared.map(p=><th scope="col" key={p.sku}><Link href={`/courses/${p.slug}`}>{p.title} ↗</Link></th>)}</tr></thead><tbody><tr><th scope="row">难度 / 建议周期</th>{compared.map(p=><td key={p.sku}>{levelLabels[productLevel(p)]} · {p.weeks}</td>)}</tr><tr><th scope="row">参考价</th>{compared.map(p=><td key={p.sku}>{priceLabel(p)}</td>)}</tr><tr><th scope="row">开始前需要</th>{compared.map(p=><td key={p.sku}>{p.prerequisite}</td>)}</tr><tr><th scope="row">最终成果</th>{compared.map(p=><td key={p.sku}>{courseProduct(p).result}</td>)}</tr><tr><th scope="row">先体验</th>{compared.map(p=><td key={p.sku}><Link href={previewHref(p)}>免费样课 ↗</Link><button className="lp-text-button" onClick={()=>toggle(p.sku)}>移出对比<span className="sr-only">{p.title}</span></button></td>)}</tr></tbody></table></div></section>}
   <p className="ax-footnote">价格、交付范围与实战环境以课程页及订单为准。阅读估时不含实验；建议周期不代表授课班期。</p>
   <section className="ax-section" id="samples"><div className="ax-section-title"><div><p className="ax-overline">先读一节，再做选择</p><h2>免费样课</h2></div><Link href="/workbuddy" className="ac-text-link">零基础免费课 ↗</Link></div><div className="ax-sample-grid">{["u2","p3","p1","p4","rag","u1"].map(sku=>{const p=programs.find(p=>p.sku===sku)!;const u=programUnits(p).find(u=>u.free)!;return <Link className="ax-sample" href={previewHref(p)} key={sku}><small>{p.title} · {u.minutes} 分钟阅读</small><h3>{u.title} ↗</h3><p>{u.objective}</p></Link>;})}</div></section>
 </div>;
}