"use client";
import {useEffect,useState} from "react";
import Image from "next/image";
import Link from "next/link";
import dynamic from "next/dynamic";
import {knowledgeDomains,knowledgeNodeCount} from "@/lib/knowledge-map";
import {architectureNodes,architectureTour} from "@/lib/architecture";
import {programs,units} from "@/lib/academy";
const Scene=dynamic(()=>import("./curriculum-scene").then(m=>m.CurriculumScene),{ssr:false});

export function CurriculumHero(){
 const [active,setActive]=useState(3);const [mode,setMode]=useState<"cinematic"|"3d">("cinematic");const [playing,setPlaying]=useState(false);const [elapsed,setElapsed]=useState(0);const [motion,setMotion]=useState(true);const [reduced,setReduced]=useState(false);
 const domain=knowledgeDomains[active];const node=architectureNodes[active];const course=programs.find(p=>p.sku===domain.sku)!;
 useEffect(()=>{const media=matchMedia("(prefers-reduced-motion: reduce)");const update=()=>setReduced(media.matches);update();media.addEventListener("change",update);return()=>media.removeEventListener("change",update);},[]);
 useEffect(()=>{if(!playing)return;let previous=performance.now();let current=elapsed>=60?0:elapsed;const timer=setInterval(()=>{const now=performance.now();if(!document.hidden){current=Math.min(60,current+Math.min((now-previous)/1000,.5));setElapsed(current);setActive(architectureTour[Math.min(6,Math.floor(current/(60/7)))]);if(current>=60)setPlaying(false);}previous=now;},200);return()=>clearInterval(timer);},[playing]);

 function select(index:number){setActive(index);setPlaying(false);}
 function tour(){if(playing){setPlaying(false);return;}if(elapsed===0||elapsed>=60){setElapsed(0);setActive(0);}setMode("3d");setPlaying(true);}
 return <section className={`cx-hero ${playing&&!reduced?"cx-touring":""} ${mode==="3d"?"cx-mode-3d":""}`} aria-label="AI 工程全栈课程体系介绍">
  <div className="cx-backdrop"><Image src="/images/ai-curriculum-cinematic.png" alt="七个技术领域相互连接的 AI 工程概念全景，包含模型、训练、推理、应用与算力基础设施" fill priority sizes="100vw"/></div><div className="cx-hero-shade"/>
  <div className="container cx-hero-inner"><div className="cx-hero-copy"><p className="cx-kicker"><span/> THE COMPLETE AI ENGINEERING PICTURE</p><h1>从一行代码，<br/>到一整套<br/><em>AI 系统。</em></h1><p className="cx-hero-description">模型、训练、推理、应用与算力平台。<br/>把零散知识连成系统，把工程能力练成作品。</p><div className="cx-hero-actions"><Link href="/courses" className="btn btn-primary">选择我的进阶路径 ↗</Link><button onClick={tour} className="cx-tour-button" aria-pressed={playing}><span>{playing?"Ⅱ":"▶"}</span>{playing?"暂停体系导览":"播放 60 秒体系导览"}</button></div><div className="cx-hero-numbers"><div><b>7</b><span>相连的技术领域</span></div><div><b>{knowledgeNodeCount}</b><span>知识导航节点</span></div><div><b>{Object.keys(units).length}</b><span>图文学习单元</span></div></div><p className="cx-scope-note">知识导航包含课程正文、手册导读与延伸主题；具体交付以各课程大纲为准。</p></div>
   <div className="cx-experience"><div className="cx-experience-top"><span>AI SYSTEMS / EXPLORE THE ARCHITECTURE</span><div><button aria-pressed={mode==="cinematic"} onClick={()=>setMode("cinematic")}>全景</button><button aria-pressed={mode==="3d"} onClick={()=>setMode("3d")}>交互 3D ↗</button></div></div>{mode==="3d"&&<><div className="cx-3d-intro"><div><p className="ac-eyebrow">AN ARCHITECTURE YOU CAN ACTUALLY READ</p><h1>每项技术，都在系统里有自己的位置。</h1><p>从环境和算力，到模型、训练、推理与应用。点击区域，看职责、连接和对应课程。</p></div><button onClick={tour} className="cx-tour-button" aria-pressed={playing}><span>{playing?"Ⅱ":"▶"}</span>{playing?"暂停体系导览":"播放 60 秒体系导览"}</button></div><Scene active={active} onSelect={select} paused={!motion||reduced}/></>}
    <div className="cx-floating-labels" aria-hidden="true"><span>TRANSFORMER / MoE</span><span>RAG / AGENT</span><span>TRAIN / ALIGN</span><span>INFERENCE / KV</span><span>GPU / PLATFORM</span><span>DELIVER / OPERATE</span></div>
    <div className="cx-scene-controls">{mode==="3d"?<><span>拖动旋转 · 点击区域查看技术与课程</span><button onClick={()=>setMotion(!motion)} aria-pressed={motion}>{motion?"暂停旋转":"恢复旋转"}</button></>:<span>模型 × 系统 × 工程实践</span>}<span className="cx-live-label"><i/> {mode==="3d"?"LIVE 3D":"CURRICULUM OVERVIEW"}</span></div>
    <div className="cx-domain-card" id="architecture-detail" style={{"--domain-color":domain.color} as React.CSSProperties} key={domain.id}><div><span>0{active+1} / {domain.en}</span><Link href={domain.href}>{domain.name} ↗</Link></div><h2>{domain.question}</h2>{mode==="3d"?<><p className="cx-role-summary"><b>负责什么</b>{node.responsibility}</p><p className="cx-role-relation"><b>怎样连接</b>{node.connection}</p><div className="cx-tech-role-grid">{node.skills.map(([tech,role])=><article key={tech}><h3>{tech}</h3><p>{role}</p></article>)}</div><div className="cx-mapped-course"><div><small>对应学习入口</small><Link href={domain.href}>{course.title} ↗</Link></div><p><b>实践交付</b>{domain.project}</p></div></>:<p>{domain.summary}</p>}<div className="cx-domain-flow">{domain.flow.map((step,i)=><span key={step}>{i>0&&<b>→</b>}{step}</span>)}</div><div className="cx-domain-card-bottom"><span>{domain.technologies.slice(0,4).join(" · ")}</span><Link href={domain.sample}>进入真实样课 ↗</Link></div></div>
   </div>
  </div>
  <div className="container cx-layer-nav" aria-label="选择技术领域">{knowledgeDomains.map((d,i)=><button key={d.id} onClick={()=>select(i)} aria-pressed={active===i} style={{"--domain-color":d.color} as React.CSSProperties}><small>0{i+1}</small>{d.name}<i/></button>)}</div>
  <div className="cx-tour-progress" aria-label={`体系导览进度 ${Math.round(elapsed)} / 60 秒`}><span style={{width:`${elapsed/60*100}%`}}/></div>
 </section>;
}

export function KnowledgeAtlas(){
 const [selected,setSelected]=useState("all");
 const domains=selected==="all"?knowledgeDomains:knowledgeDomains.filter(d=>d.id===selected);
 return <section className="cx-atlas container ac-section" id="knowledge-map"><div className="ac-section-top"><div><p className="ac-eyebrow">ZOOM OUT. CONNECT THE DOTS. BUILD THE SYSTEM.</p><h2>你看到的是技术名词。<br/><span>我们帮你看见它们之间的关系。</span></h2><p className="ac-muted">从基础到模型，从单卡到集群，从一个回答到可靠服务。每个领域，都连接具体任务和学习入口。</p></div><Link href="/methodology" className="ac-text-link">看懂体系怎样转化为能力 ↗</Link></div><div className="cx-atlas-filter" aria-label="筛选知识领域"><button onClick={()=>setSelected("all")} aria-pressed={selected==="all"}>完整全景</button>{knowledgeDomains.map(d=><button key={d.id} onClick={()=>setSelected(d.id)} aria-pressed={selected===d.id}>{d.name}</button>)}</div><div className="cx-atlas-grid">{domains.map((d,i)=><article className="cx-atlas-card" key={d.id} style={{"--domain-color":d.color} as React.CSSProperties}><div className="cx-atlas-heading"><span>0{knowledgeDomains.indexOf(d)+1}</span><div><p>{d.en}</p><h3>{d.name}</h3></div><Link href={d.href} aria-label={`查看${d.name}对应课程`}>↗</Link></div><p className="cx-atlas-question">{d.question}</p><div className="cx-tech-nodes">{d.technologies.map(t=><span key={t}>{t}</span>)}</div><details><summary>手册与延伸主题 <span>+{d.extension.length}</span></summary><div className="cx-tech-nodes cx-extension-nodes">{d.extension.map(t=><span key={t}>{t}</span>)}</div><p>用于连接知识背景，深度与交付以具体课程或手册目录为准。</p></details><div className="cx-atlas-project"><small>通过任务理解系统</small><p>{d.project}</p></div><div className="cx-atlas-links"><Link href={d.sample}>先读真实内容 →</Link><Link href={d.href}>看学习路径 ↗</Link></div></article>)}</div><p className="cx-atlas-note">基础概念、框架与工程任务按关系组织，并非每个名词都对应独立课程。进阶训练和多卡实验需满足先修与硬件条件。</p></section>;
}
