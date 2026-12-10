"use client";
import {useEffect,useRef,type CSSProperties} from "react";
import {architectureLayers} from "@/lib/architecture";
import "./architecture-3d.css";
export function Architecture3DTower(){
  const stage=useRef<HTMLDivElement|null>(null);
  useEffect(()=>{
    const el=stage.current;if(!el)return;
    const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if(reduced)return;
    let raf=0;
    const move=(e:PointerEvent)=>{
      if(e.pointerType==="touch")return;
      const r=el.getBoundingClientRect(),px=(e.clientX-r.left)/r.width-.5,py=(e.clientY-r.top)/r.height-.5;
      cancelAnimationFrame(raf);
      raf=requestAnimationFrame(()=>{
        el.style.setProperty("--tiltX",`${(-py*8).toFixed(2)}deg`);
        el.style.setProperty("--tiltY",`${(px*10).toFixed(2)}deg`);
      });
    };
    const leave=()=>{
      cancelAnimationFrame(raf);
      el.style.setProperty("--tiltX","0deg");
      el.style.setProperty("--tiltY","0deg");
    };
    el.addEventListener("pointermove",move);
    el.addEventListener("pointerleave",leave);
    return()=>{el.removeEventListener("pointermove",move);el.removeEventListener("pointerleave",leave);};
  },[]);
  return <section className="arch3d" aria-labelledby="arch3d-title">
    <div className="arch3d-head">
      <div><p className="ax-overline">THE AI STACK · 六层能力塔</p><h2 id="arch3d-title">从底层算力，到能交付的应用。</h2><p>六层能力层层叠加。悬停查看每一层的职责，点击直达对应课程。</p></div>
      <span className="arch3d-badge">3D 能力地图</span>
    </div>
    <div className="arch3d-viewport" ref={stage}>
      <div className="arch3d-floor" aria-hidden="true"/>
      <ol className="arch3d-list">
        {architectureLayers.map((l,i)=><li key={l.id} className="arch3d-layer" style={{"--i":i} as CSSProperties}>
          <a className="arch3d-card" href={`#${l.id}`} aria-label={`${l.title}：${l.heading}，前往该层课程`}>
            <span className="arch3d-no">0{i+1}</span>
            <span className="arch3d-body"><strong>{l.title}</strong><span>{l.heading}</span></span>
            <span className="arch3d-tech">{l.technologies.slice(0,3).join(" · ")}</span>
            <span className="arch3d-go" aria-hidden="true">进入 ↗</span>
          </a>
        </li>)}
      </ol>
    </div>
    <p className="arch3d-hint">在卡片上移动鼠标查看深度 · 点击任意一层直达课程地图</p>
  </section>;
}
