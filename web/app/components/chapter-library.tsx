"use client";
import {useState} from "react";
import Link from "next/link";
import Image from "next/image";
import catalog from "@/content/chapter-delivery.json";

type Entry={uid:string;title:string;role:string;image:string|null;kit:string|null;summary?:string;courses:{slug:string}[]};
const groups=[{id:"main",label:"主线章节",roles:["main"]},{id:"topic",label:"专题拓展",roles:["topic"]},{id:"delivery",label:"总览 · 项目 · 复盘",roles:["overview","project","review"]},{id:"handbook",label:"完整讲义汇编",roles:["handbook"]}];

export function ChapterLibrary({slug}:{slug:string}){
 const [active,setActive]=useState("main"),[query,setQuery]=useState("");
 const entries=(catalog.chapters as Entry[]).filter(e=>e.courses.some(c=>c.slug===slug));
 const group=groups.find(g=>g.id===active)!;
 const shown=entries.filter(e=>group.roles.includes(e.role)&&(!query.trim()||(e.title+" "+(e.summary??"")).toLowerCase().includes(query.trim().toLowerCase())));
 return <section id="chapter-library" className="cc-library" aria-label="章节系统图与独立实训"><p className="ac-eyebrow">ONE CHAPTER. ONE SYSTEM VIEW. A CHECKABLE DELIVERY.</p><h2>逐章看懂系统，再用证据完成交付。</h2><p>主线建立完整能力，专题用于补缺与迁移，项目和复盘收拢到同一个决定。汇编集中查阅主线正文。</p><div className="cc-library-controls"><div role="group" aria-label="章节类型">{groups.map(g=><button key={g.id} type="button" aria-pressed={g.id===active} onClick={()=>setActive(g.id)}>{g.label}<span>{entries.filter(e=>g.roles.includes(e.role)).length}</span></button>)}</div><label>查找章节<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="例如：KV、引用、排障"/></label></div><p className="cc-library-count" role="status">{group.label} · {shown.length} 个单元{active==="topic"?" · 部分机制与主线复用，专题内说明复用关系与迁移任务。":""}</p><div className="cc-library-grid">{shown.map((entry,index)=><article key={entry.uid} className="cc-library-card"><Link href={`/learn/${slug}?unit=${encodeURIComponent(entry.uid)}`} className="cc-library-visual">{entry.image?<Image unoptimized src={entry.image} width={1672} height={941} alt={entry.title+"的组件、技术机制与工作流图"}/>:<span>打开章节，查看完整机制与实训</span>}</Link><div><span className="cc-library-number">{String(index+1).padStart(2,"0")} / {group.label}</span><h3><Link href={`/learn/${slug}?unit=${encodeURIComponent(entry.uid)}`}>{entry.title}</Link></h3><p>{entry.summary??"从业务输入与技术部件出发，解释流程、失败与验收；完成基线、故障和独立迁移。"}</p><div className="cc-library-links"><Link href={`/learn/${slug}?unit=${encodeURIComponent(entry.uid)}`}>进入章节 ↗</Link>{entry.image&&<a href={entry.image} target="_blank" rel="noreferrer">放大系统图 ↗</a>}{entry.kit&&<a href={entry.kit} download>独立实训包 ↓</a>}</div></div></article>)}</div>{shown.length===0&&<p className="cc-library-empty">没有匹配的章节。清空关键词或切换章节类型。</p>}</section>;
}
