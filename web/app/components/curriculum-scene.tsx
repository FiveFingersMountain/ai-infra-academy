"use client";
import {useEffect,useRef,useState} from "react";
import type * as Three from "three";
import {knowledgeDomains} from "@/lib/knowledge-map";
import {architectureNodes,architectureRoutes,type ArchitectureRoute} from "@/lib/architecture";

export function CurriculumScene({active,onSelect,paused}:{active:number;onSelect:(index:number)=>void;paused:boolean}){
 const host=useRef<HTMLDivElement>(null);
 const callouts=useRef<(SVGPathElement|null)[]>([]);
 const labels=useRef<(HTMLButtonElement|null)[]>([]);
 const activeRef=useRef(active),pausedRef=useRef(paused),selectRef=useRef(onSelect);
 const [route,setRoute]=useState<ArchitectureRoute>("structure");const routeRef=useRef(route);
 const [state,setState]=useState("loading");
 useEffect(()=>{activeRef.current=active;},[active]);
 useEffect(()=>{pausedRef.current=paused;},[paused]);
 useEffect(()=>{selectRef.current=onSelect;},[onSelect]);
 useEffect(()=>{routeRef.current=route;},[route]);
 useEffect(()=>{
  const element=host.current;if(!element)return;let alive=true;let cleanup=()=>{};
  import("three").then(THREE=>{
   if(!alive)return;
   let renderer:Three.WebGLRenderer;
   try{renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:"low-power"});}catch{setState("fallback");return;}
   renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.6));renderer.setClearColor(0x07121e,0);
   renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.65;
   renderer.domElement.setAttribute("aria-hidden","true");element.appendChild(renderer.domElement);
   const scene=new THREE.Scene();const camera=new THREE.OrthographicCamera(-8,8,5,-5,.1,100);camera.position.set(8,5.7,15);camera.lookAt(0,0,0);
   const root=new THREE.Group();scene.add(root);
   scene.add(new THREE.AmbientLight(0xbcd7f5,2.1));const key=new THREE.DirectionalLight(0xffd7a6,4);key.position.set(3,8,10);scene.add(key);
   const fill=new THREE.PointLight(0x78c8ff,60,25);fill.position.set(-3,2,-4);scene.add(fill);
   const groups:Three.Group[]=[];const plates:Three.MeshStandardMaterial[]=[];const hits:Three.Object3D[]=[];
   function box(group:Three.Group,size:[number,number,number],position:[number,number,number],color:Three.Color,index:number,glass=false){
    const geometry=new THREE.BoxGeometry(...size);
    const material=new THREE.MeshStandardMaterial({color:glass?0x20374d:0x314963,metalness:.65,roughness:.28,transparent:glass,opacity:glass?.68:1,emissive:color,emissiveIntensity:glass?.04:.07});
    const mesh=new THREE.Mesh(geometry,material);mesh.position.set(...position);mesh.userData.domain=index;group.add(mesh);hits.push(mesh);
    const edgeMaterial=new THREE.LineBasicMaterial({color,transparent:true,opacity:.72});
    const outline=new THREE.LineSegments(new THREE.EdgesGeometry(geometry),edgeMaterial);outline.position.copy(mesh.position);group.add(outline);
    return material;
   }
   architectureNodes.forEach((node,i)=>{
    const group=new THREE.Group();group.position.set(...node.position);root.add(group);groups.push(group);
    const color=new THREE.Color(knowledgeDomains[i].color);plates.push(box(group,node.size,[0,0,0],color,i,true));
    if(node.id==="production"){
     for(let j=0;j<6;j++)box(group,[.55,.08,.55],[0,-2.8+j*1.12,0],color,i);
    }else if(node.id==="model"){
     for(let j=0;j<5;j++)box(group,[1.2,.07,1.1],[0,.17+j*.16,0],color,i,true);
     box(group,[.32,.32,.32],[0,1.05,0],color,i);
    }else{
     const count=node.id==="platform"?6:node.id==="foundation"?4:3;
     for(let j=0;j<count;j++){
      const x=(j-(count-1)/2)*(node.size[0]/(count+.6));
      const levels=node.id==="platform"?3:node.id==="training"?2:1;
      for(let k=0;k<levels;k++)box(group,[node.id==="platform"?.55:.6,.19,.8],[x,.22+k*.25,0],color,i);
      const led=new THREE.Mesh(new THREE.BoxGeometry(.35,.018,.04),new THREE.MeshBasicMaterial({color}));led.position.set(x,.34+(levels-1)*.25,.42);group.add(led);
     }
     if(node.id==="inference")for(let j=0;j<4;j++)box(group,[.12,.25,.5],[-.55+j*.35,.55,0],color,i,true);
    }
   });
   type Edge={from:number;to:number;kind:"support"|"request"|"artifact";curve:Three.CatmullRomCurve3;material:Three.MeshBasicMaterial;dots:Three.Mesh[]};
   const edges:Edge[]=[];
   function edge(from:number,to:number,kind:Edge["kind"],offset=0){
    const start=new THREE.Vector3(...architectureNodes[from].position).add(new THREE.Vector3(0,.3,offset));
    const end=new THREE.Vector3(...architectureNodes[to].position).add(new THREE.Vector3(0,.3,offset));
    const middle=start.clone().lerp(end,.5);middle.z+=kind==="artifact"?1.6:.35;
    const curve=new THREE.CatmullRomCurve3([start,middle,end]);const color=kind==="request"?0x7dd6cf:kind==="artifact"?0xc1a9ef:0x91b3e9;
    const material=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.5});root.add(new THREE.Mesh(new THREE.TubeGeometry(curve,24,.016,5,false),material));
    const arrow=new THREE.ArrowHelper(curve.getTangent(.72),curve.getPoint(.72),.2,color,.15,.1);root.add(arrow);
    const dots=Array.from({length:3},()=>{const dot=new THREE.Mesh(new THREE.SphereGeometry(.045,8,8),new THREE.MeshBasicMaterial({color}));root.add(dot);return dot;});
    edges.push({from,to,kind,curve,material,dots});
   }
   edge(0,5,"support");edge(5,1,"support");edge(1,2,"artifact",-.25);edge(2,1,"artifact",.4);edge(1,3,"artifact",-.2);
   edge(4,3,"request",.5);edge(3,1,"request",.6);edge(1,3,"request",.8);edge(3,4,"request",.8);
   // A separate governance rail reaches every region, instead of pretending
   // that reliability is a final serial stage in the request path.
   const governanceLines:Three.LineDashedMaterial[]=[];
   architectureNodes.forEach((node,i)=>{if(i===6)return;const a=new THREE.Vector3(-3.8,node.position[1],-.45),b=new THREE.Vector3(...node.position);const material=new THREE.LineDashedMaterial({color:0xe1b1a0,dashSize:.1,gapSize:.08,transparent:true,opacity:.28});const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([a,b]),material);line.computeLineDistances();root.add(line);governanceLines.push(material);});
   const floor=new THREE.GridHelper(15,24,0x456578,0x203d53);floor.position.y=-3.65;root.add(floor);
   let width=0,height=0;
   const resize=()=>{width=element.clientWidth;height=element.clientHeight;if(!width||!height)return;renderer.setSize(width,height);const half=width<600?7.5:width>1000?4.4:4.8;const aspect=width/height;camera.left=-half*aspect;camera.right=half*aspect;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();};
   const observer=new ResizeObserver(resize);observer.observe(element);resize();
   let dragging=false,startX=0,total=0,rotation=0,visible=true;
   const pointer=new THREE.Vector2(),raycaster=new THREE.Raycaster();
   const down=(event:PointerEvent)=>{dragging=true;startX=event.clientX;total=0;renderer.domElement.setPointerCapture(event.pointerId);};
   const move=(event:PointerEvent)=>{if(!dragging)return;const delta=event.clientX-startX;total+=Math.abs(delta);rotation=Math.max(-.8,Math.min(.8,rotation+delta*.005));startX=event.clientX;};
   const up=(event:PointerEvent)=>{dragging=false;if(renderer.domElement.hasPointerCapture(event.pointerId))renderer.domElement.releasePointerCapture(event.pointerId);if(total>4)return;const rect=element.getBoundingClientRect();pointer.set((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1);raycaster.setFromCamera(pointer,camera);const hit=raycaster.intersectObjects(hits,false)[0];if(hit)selectRef.current(Number(hit.object.userData.domain));};
   const cancel=()=>{dragging=false;};
   renderer.domElement.addEventListener("pointerdown",down);renderer.domElement.addEventListener("pointermove",move);renderer.domElement.addEventListener("pointerup",up);renderer.domElement.addEventListener("pointercancel",cancel);
   const visibility=new IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting??false;});visibility.observe(element);
   const reduced=matchMedia("(prefers-reduced-motion: reduce)");const projected=new THREE.Vector3();let frame=0,last=0,elapsed=0;
   const draw=(now:number)=>{
    if(!alive)return;frame=requestAnimationFrame(draw);if(!visible||document.hidden||now-last<32)return;
    const delta=Math.min((now-last)/1000,.06);last=now;if(!pausedRef.current&&!reduced.matches)elapsed+=delta;
    root.rotation.y=.08+rotation+Math.sin(elapsed*.25)*.08;root.updateMatrixWorld(true);camera.updateMatrixWorld();
    const routeData=architectureRoutes[routeRef.current];
    groups.forEach((group,i)=>{
     const selected=i===activeRef.current;plates[i].emissiveIntensity=selected?.45:routeData.active.includes(architectureNodes[i].id)?.12:.015;
     const path=callouts.current[i],label=labels.current[i];if(!path||!label||!width||!height)return;
     group.getWorldPosition(projected);projected.y+=.25;projected.project(camera);
     const x=(projected.x+1)*50,y=(-projected.y+1)*50;
     const originX=(architectureNodes[i].side==="left"?label.offsetLeft+label.offsetWidth:label.offsetLeft)/width*100;
     const originY=(label.offsetTop+label.offsetHeight/2)/height*100;
     path.setAttribute("d",`M ${originX} ${originY} H ${(originX+x)/2} L ${x} ${y}`);
    });
    edges.forEach((item,i)=>{const relevant=routeRef.current==="structure"||(routeRef.current==="request"&&item.kind==="request")||(routeRef.current==="delivery"&&item.kind==="artifact");item.material.opacity=relevant?.68:.08;item.dots.forEach((dot,j)=>{dot.visible=relevant;dot.position.copy(item.curve.getPoint((elapsed*.18+j/3+i*.09)%1));});});
    governanceLines.forEach(material=>{material.opacity=activeRef.current===6?.7:.22;});renderer.render(scene,camera);
   };
   frame=requestAnimationFrame(draw);setState("ready");
   cleanup=()=>{cancelAnimationFrame(frame);observer.disconnect();visibility.disconnect();renderer.domElement.removeEventListener("pointerdown",down);renderer.domElement.removeEventListener("pointermove",move);renderer.domElement.removeEventListener("pointerup",up);renderer.domElement.removeEventListener("pointercancel",cancel);const geometries=new Set<Three.BufferGeometry>(),materials=new Set<Three.Material>();scene.traverse(object=>{const mesh=object as Three.Mesh;if(mesh.geometry)geometries.add(mesh.geometry);if(mesh.material)(Array.isArray(mesh.material)?mesh.material:[mesh.material]).forEach(m=>materials.add(m));});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());renderer.dispose();renderer.domElement.remove();};
  }).catch(()=>{if(alive)setState("fallback");});
  return()=>{alive=false;cleanup();};
 },[]);
 const current=architectureRoutes[route];
 return <div className={`cx-webgl cx-webgl-${state}`} role="group" aria-label="AI 工程架构：可选择技术区域，查看职责、支撑关系、请求流与模型交付">
  <div className="cx-architecture-toolbar"><div aria-label="选择架构视角">{(Object.keys(architectureRoutes) as ArchitectureRoute[]).map(key=><button key={key} onClick={()=>setRoute(key)} aria-pressed={route===key}>{architectureRoutes[key].name}</button>)}</div><div className="cx-architecture-current"><span>已选：{knowledgeDomains[active].name}</span><a href="#architecture-detail">查看技术职责与对应课程 ↓</a></div></div>
  <div className="cx-architecture-stage" ref={host}>
   <svg className="cx-architecture-callouts" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">{architectureNodes.map((node,i)=><path key={node.id} ref={el=>{callouts.current[i]=el;}} d={`M ${node.side==="left"?25:75} ${node.top+4} L 50 ${55-node.position[1]*10}`} stroke={knowledgeDomains[i].color} className={active===i?"is-active":""}/>)}</svg>
   {architectureNodes.map((node,i)=><button className={`cx-node-label cx-node-${node.side}`} data-domain={node.id} key={node.id} ref={el=>{labels.current[i]=el;}} style={{top:`${node.top}%`,"--node-color":knowledgeDomains[i].color} as React.CSSProperties} onClick={()=>onSelect(i)} aria-pressed={active===i} aria-label={`${knowledgeDomains[i].name}：${node.role}`}><small>{node.role}</small><strong>{knowledgeDomains[i].name}<i aria-hidden="true">{active===i?"●":"+"}</i></strong><span>{node.tags.join(" / ")}</span></button>)}
   {state==="loading"&&<span className="cx-scene-state">正在构建架构模型…</span>}
   {state==="fallback"&&<span className="cx-scene-state">当前设备使用架构示意。技术区域、关系切换和课程说明仍可操作。</span>}
  </div>
  <div className="cx-architecture-explanation"><strong>{current.chain}</strong><p>{current.note}</p><div><span><i className="cx-key-support"/>资源与环境支撑</span><span><i className="cx-key-artifact"/>模型资产与交付</span><span><i className="cx-key-request"/>在线请求与结果</span><span><i className="cx-key-governance"/>贯穿全栈治理</span></div></div>
 </div>;
}
