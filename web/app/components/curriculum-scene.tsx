"use client";
import {useEffect,useId,useMemo,useRef,useState} from "react";
import Link from "next/link";
import {getSystemStory,storyModes,type StoryMode,type StoryEdge,type StoryNode} from "@/lib/system-stories";
import {knowledgeDomains} from "@/lib/knowledge-map";
import {DomainCourseBridge} from "./curriculum-map";
import {domainNumbers,type DomainId} from "@/lib/curriculum";
import {StoryModels} from "./story-models";

type FocusRequest={domain:string;serial:number}|null;
type Props={active:number;onSelect:(index:number)=>void;paused:boolean;demoSignal?:number;focusRequest?:FocusRequest};
const DURATION=4800;
function edgeGeometry(edge:StoryEdge,nodes:StoryNode[]){
 const a=nodes.find(n=>n.id===edge.from)!,b=nodes.find(n=>n.id===edge.to)!;
 const dx=b.x-a.x,dy=b.y-a.y;const length=Math.hypot(dx,dy)||1;
 const x1=a.x*12+dx/length*58,y1=a.y*4.8-29+dy/length*30;
 const x2=b.x*12-dx/length*58,y2=b.y*4.8-29-dy/length*30;
 const path=edge.path??`M ${x1} ${y1} C ${x1+(x2-x1)*.5} ${y1}, ${x1+(x2-x1)*.5} ${y2}, ${x2} ${y2}`;
 return {path,label:edge.labelAt??[(x1+x2)/2,(y1+y2)/2-22] as [number,number]};
}
export function CurriculumScene({onSelect,paused,demoSignal=0,focusRequest=null}:Props){
 const [mode,setMode]=useState<StoryMode>("request"),[step,setStep]=useState(0),[playing,setPlaying]=useState(false),[progress,setProgress]=useState(0),[pretrained,setPretrained]=useState(false),[reduced,setReduced]=useState(false);
 const story=useMemo(()=>getSystemStory(mode,pretrained),[mode,pretrained]);const current=story.steps[Math.min(step,story.steps.length-1)];
 const scroll=useRef<HTMLDivElement>(null),stage=useRef<HTMLDivElement>(null),root=useRef<HTMLDivElement>(null);const selection=useRef(onSelect);const counter=useRef(progress);const lastSignal=useRef(0),lastFocus=useRef(0);const marker=useId().replace(/:/g,"");
 useEffect(()=>{selection.current=onSelect;},[onSelect]);useEffect(()=>{counter.current=progress;},[progress]);
 useEffect(()=>{const media=matchMedia("(prefers-reduced-motion: reduce)");const update=()=>setReduced(media.matches);update();media.addEventListener("change",update);return()=>media.removeEventListener("change",update);},[]);
 useEffect(()=>{const index=knowledgeDomains.findIndex(d=>d.id===current.domain);if(index>=0)selection.current(index);},[current.domain]);
 useEffect(()=>{if(!demoSignal||demoSignal===lastSignal.current)return;lastSignal.current=demoSignal;setMode("request");setStep(0);setProgress(0);setPlaying(true);},[demoSignal]);
 useEffect(()=>{if(!focusRequest||focusRequest.serial===lastFocus.current)return;lastFocus.current=focusRequest.serial;const map=getSystemStory("structure");const index=map.steps.findIndex(s=>s.domain===focusRequest.domain);setMode("structure");setStep(Math.max(0,index));setProgress(0);setPlaying(false);},[focusRequest]);
 useEffect(()=>{if(!playing||paused)return;let elapsed=counter.current;let previous=performance.now();const timer=setInterval(()=>{const now=performance.now();if(!document.hidden){elapsed+=Math.min(now-previous,250)/DURATION;if(elapsed>=1){if(step<story.steps.length-1){setStep(step+1);setProgress(0);}else{setProgress(1);setPlaying(false);}}else setProgress(elapsed);}previous=now;},100);return()=>clearInterval(timer);},[playing,paused,step,story]);
 useEffect(()=>{const viewport=scroll.current,content=stage.current;if(!viewport||!content||viewport.clientWidth>=content.clientWidth)return;const node=story.nodes.find(n=>n.id===current.node);if(node)viewport.scrollTo({left:node.x/100*content.clientWidth-viewport.clientWidth/2,behavior:reduced?"auto":"smooth"});},[current.node,story,reduced]);
 function changeMode(next:StoryMode){setMode(next);setStep(0);setProgress(0);setPlaying(!reduced&&!paused);}
 function chooseStep(index:number){setStep(Math.max(0,Math.min(index,story.steps.length-1)));setProgress(0);setPlaying(false);}
 function chooseNode(id:string){if(id===current.node){setPlaying(false);return;}const index=story.steps.findIndex(s=>s.node===id);chooseStep(id==="kv"?4:Math.max(0,index));}
 function play(){if(playing){setPlaying(false);return;}if(progress>=1){setStep(0);setProgress(0);}setPlaying(true);}
 const activeEdges=new Set(current.edges),visitedEdges=new Set(story.steps.slice(0,step).flatMap(s=>s.edges));const completedNodes=new Set(story.steps.slice(0,step).map(s=>s.node));
 const rollback=mode==="delivery"&&current.id==="rollback";const domain=knowledgeDomains.find(d=>d.id===current.domain)!;
 const artifact=current.id==="decode"&&(playing||progress>0)&&progress<1?current.artifact.slice(0,Math.max(8,Math.floor(progress*current.artifact.length))):current.artifact;
 const value=(step+progress)/story.steps.length;
 return <div className={`se-experience se-mode-${mode} ${rollback?"se-is-rollback":""}`} style={{"--story-color":rollback?"#bf6758":story.color} as React.CSSProperties} ref={root} data-story={mode} data-step={current.id} data-playing={playing}>
  <div className="se-mode-bar"><div className="se-mode-tabs" role="tablist" aria-label="选择系统演示">{storyModes.map(([key,label,subtitle],i)=><button key={key} role="tab" aria-selected={mode===key} aria-controls="system-story-panel" id={`story-tab-${key}`} tabIndex={mode===key?0:-1} onClick={()=>changeMode(key)} onKeyDown={e=>{if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();const next=(i+(e.key==="ArrowRight"?1:2))%3;changeMode(storyModes[next][0]);document.getElementById(`story-tab-${storyModes[next][0]}`)?.focus();}}}><b>0{i+1}</b><span>{label}<small>{subtitle}</small></span><i aria-hidden="true">↗</i></button>)}</div><span className="se-demo-label"><i/>交互教学示意</span></div>
  <section id="system-story-panel" role="tabpanel" aria-labelledby={`story-tab-${mode}`}>
   <div className="se-story-header"><div><p>{story.eyebrow}</p><h2>{story.title}</h2><span>{story.intro}</span></div><div className="se-player"><button className="se-play" onClick={play} aria-pressed={playing}>{playing?"Ⅱ 暂停演示":progress>=1?"↻ 重新演示":"▶ 播放演示"}</button><div><button onClick={()=>chooseStep(step-1)} disabled={step===0} aria-label="上一步">←</button><span>{String(step+1).padStart(2,"0")} <i>/ {String(story.steps.length).padStart(2,"0")}</i></span><button onClick={()=>chooseStep(step+1)} disabled={step===story.steps.length-1} aria-label="下一步">→</button><button onClick={()=>{chooseStep(0);}} aria-label="重置演示">↺</button></div></div></div>
   {mode==="delivery"&&<div className="se-delivery-options"><span>模型来源</span><button aria-pressed={!pretrained} onClick={()=>{setPretrained(false);chooseStep(0);}}>训练得到的模型</button><button aria-pressed={pretrained} onClick={()=>{setPretrained(true);chooseStep(0);}}>已有模型权重</button><button className="se-rollback-button" onClick={()=>{chooseStep(story.steps.length-1);setPlaying(!reduced);}}>↶ 演示异常回滚</button></div>}
   <div className="se-timeline" aria-label="选择演示步骤">{story.steps.map((item,i)=><button key={item.id} onClick={()=>chooseStep(i)} aria-current={step===i?"step":undefined} className={i<step?"is-complete":""}><b>{i<step?"✓":String(i+1).padStart(2,"0")}</b><span>{item.title}</span>{step===i&&<i style={{width:`${Math.max(3,progress*100)}%`}}/>}</button>)}</div>
   <div className="se-canvas-hint"><span>{mode==="structure"?"虚线表示支撑关系；实线表示调用或模型资产。":"跟随高亮箭头，观察当前步骤。"}</span><span>可点击组件 · 左右滑动查看全景</span></div>
   <div className="se-scroll" ref={scroll}><div className="se-stage" ref={stage} key={`${mode}-${pretrained}`}>
    <div className="se-stage-grid" aria-hidden="true"/>
    <StoryModels nodes={story.nodes} activeNode={current.node} phase={current.id} color={rollback?"#2d8775":story.color} paused={paused||reduced||!playing} progress={progress} onChoose={chooseNode}/>
    <svg className="se-flow-map" viewBox="0 0 1200 480" preserveAspectRatio="none" aria-label={`${story.title}的${story.edges.length}条关系连线`}>
     <defs><marker id={`arrow-${marker}`} markerWidth="9" markerHeight="9" refX="7.5" refY="4.5" orient="auto" markerUnits="userSpaceOnUse"><path d="M 1 1 L 8 4.5 L 1 8 Z" fill="currentColor"/></marker></defs>
     {story.edges.map(edge=>{const geometry=edgeGeometry(edge,story.nodes),active=activeEdges.has(edge.id),done=visitedEdges.has(edge.id),motion=active&&playing&&!paused&&!reduced&&edge.kind!=="support";return <g key={edge.id} data-edge={edge.id} data-active={active} className={`se-edge ${active?"is-active":done?"is-complete":"is-upcoming"} ${edge.kind==="support"?"is-support":""} ${rollback&&edge.id==="canary"?"is-withdrawn":""}`}>
      <path d={geometry.path} className="se-edge-halo"/><path d={geometry.path} className="se-edge-line" markerEnd={`url(#arrow-${marker})`}/>
      {(mode!=="structure"||active)&&<g className="se-edge-label" transform={`translate(${geometry.label[0]},${geometry.label[1]})`}><rect x={-Math.max(34,edge.label.length*5.5)} y="-12" width={Math.max(68,edge.label.length*11)} height="24" rx="12"/><text textAnchor="middle" dominantBaseline="central">{edge.label}</text></g>}
      {motion&&<circle r="5.5" className="se-packet"><animateMotion dur="1.8s" repeatCount="indefinite" path={geometry.path}/></circle>}
     </g>;})}
    </svg>
    {story.nodes.map(node=>{const active=current.node===node.id||(node.id==="kv"&&['prefill','decode'].includes(current.id));return <button key={node.id} className={`se-node-label ${active?"is-active":""} ${completedNodes.has(node.id)?"is-complete":""} ${rollback&&node.id==="new"?"has-failed":""}`} style={{left:`${node.x}%`,top:`${node.y+7}%`}} data-node={node.id} data-domain={node.domain} aria-pressed={active} onClick={()=>chooseNode(node.id)}><span className="se-node-eyebrow">{rollback&&node.id==="new"?"已撤回接入":rollback&&node.id==="stable"?"已恢复服务":mode==="structure"?`${domainNumbers[node.domain as DomainId]} / ${node.subtitle}`:node.subtitle}</span><strong>{node.title}<i aria-hidden="true">{active?"●":"+"}</i></strong><small>{node.tags}</small></button>;})}
    {mode==="request"&&<div className="se-request-example"><span>示例问题</span><p>“模型服务变慢了，先查哪里？”</p></div>}
   </div></div>
   {mode!=="structure"&&<div className="se-support-strip"><span>贯穿流程的支撑</span>{[["foundation","工程环境"],["platform","GPU 与算力平台"],["production","观测、权限与可靠性"]].map(([id,label])=><button key={id} onClick={()=>{setMode("structure");setStep(getSystemStory("structure").steps.findIndex(s=>s.domain===id));setProgress(0);setPlaying(false);}}>{label} ↗</button>)}</div>}
   <div className="se-step-detail" aria-live={playing?"off":"polite"}><div className="se-explanation"><div className="se-current-title"><span>STEP {String(step+1).padStart(2,"0")}</span><b>{current.title}</b>{rollback&&<i>回滚演练</i>}</div><h3>{current.headline}</h3><p>{current.description}</p><div className="se-transformation">{[["输入",current.input],["当前处理",current.process],["输出",current.output]].map(([label,text])=><div key={label}><small>{label}</small><strong>{text}</strong></div>)}</div><div className="se-observe"><b>工程师看什么</b><span>{current.observe}</span></div><DomainCourseBridge domain={current.domain as DomainId}/></div><div className={`se-artifact ${rollback?"se-artifact-alert":""}`}><div><span>{mode==="request"?"跟随同一条请求":mode==="delivery"?"跟随同一个模型版本":"把职责连接到工程产出"}</span><b>{current.title}</b></div><pre>{artifact}{current.id==="decode"&&playing&&<i className="se-caret"/>}</pre>{mode==="request"&&['prefill','decode'].includes(current.id)&&<div className="se-kv-illustration"><span>{current.id==="prefill"?"建立输入对应的 KV 状态":"复用并追加 KV 状态"} · 示意</span><div>{Array.from({length:12},(_,i)=><i key={i} className={current.id==="decode"||i<Math.ceil((!playing&&progress===0?1:progress)*12)?"is-filled":""}/>)}</div></div>}<small>教学示意，不代表真实运行结果或性能数据。</small></div></div>
   <div className="se-total-progress" aria-label={`演示进度 ${Math.round(value*100)}%`}><span style={{width:`${value*100}%`}}/></div>
   <p className="se-boundary">{story.footnote}</p>
  </section>
 </div>;
}
