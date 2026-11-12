"use client";
import {useEffect,useRef,useState} from "react";
import {knowledgeDomains} from "@/lib/knowledge-map";
import type * as Three from "three";

export function CurriculumScene({active,onSelect,paused}:{active:number;onSelect:(index:number)=>void;paused:boolean}){
 const host=useRef<HTMLDivElement>(null);const activeRef=useRef(active);const pausedRef=useRef(paused);const selectRef=useRef(onSelect);const [state,setState]=useState("loading");
 useEffect(()=>{activeRef.current=active;},[active]);useEffect(()=>{pausedRef.current=paused;},[paused]);useEffect(()=>{selectRef.current=onSelect;},[onSelect]);
 useEffect(()=>{
  const element=host.current;if(!element)return;let alive=true;let cleanup=()=>{};
  import("three").then(THREE=>{
   if(!alive)return;
   let renderer:Three.WebGLRenderer;
   try{renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:"low-power"});}catch{setState("fallback");return;}
   renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.6));renderer.setClearColor(0x07101b,0);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.6;element.appendChild(renderer.domElement);
   renderer.domElement.setAttribute("aria-hidden","true");
   const scene=new THREE.Scene();const camera=new THREE.PerspectiveCamera(40,1,.1,100);camera.position.set(8,6,11);camera.lookAt(0,.3,0);
   const root=new THREE.Group();scene.add(root);
   scene.add(new THREE.AmbientLight(0xb5d1ff,2.2));const key=new THREE.DirectionalLight(0xffd5a0,5);key.position.set(4,10,7);scene.add(key);const fill=new THREE.PointLight(0x80caff,45,30);fill.position.set(-4,4,-5);scene.add(fill);
   const rings:Three.Group[]=[];const hitMeshes:Three.Object3D[]=[];const highlights:Three.MeshBasicMaterial[]=[];
   const geometry=new THREE.BoxGeometry(.36,.18,.42);const edgeGeometry=new THREE.EdgesGeometry(geometry);const moduleMaterial=new THREE.MeshStandardMaterial({color:0x203141,metalness:.8,roughness:.28});
   knowledgeDomains.forEach((domain,i)=>{
    const level=new THREE.Group();const y=(i-3)*1.04;const radius=2.65-i*.13;level.position.y=y;root.add(level);rings.push(level);
    const color=new THREE.Color(domain.color);const ringMaterial=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.65});highlights.push(ringMaterial);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(radius,.018,8,100),ringMaterial);ring.rotation.x=Math.PI/2;level.add(ring);
    const platform=new THREE.Mesh(new THREE.CylinderGeometry(radius+.1,radius+.16,.055,64),new THREE.MeshStandardMaterial({color:0x263b4b,metalness:.9,roughness:.3,transparent:true,opacity:.38}));platform.userData.domain=i;level.add(platform);hitMeshes.push(platform);
    const segments=9+i;
    for(let j=0;j<segments;j++){
     const angle=j/segments*Math.PI*2+i*.28;const distance=radius*.76;const stack=1+(j+i)%3;
     for(let k=0;k<stack;k++){
      const chip=new THREE.Mesh(geometry,moduleMaterial);chip.position.set(Math.cos(angle)*distance,.16+k*.22,Math.sin(angle)*distance);chip.rotation.y=-angle;chip.userData.domain=i;level.add(chip);hitMeshes.push(chip);
      const edges=new THREE.LineSegments(edgeGeometry,new THREE.LineBasicMaterial({color,transparent:true,opacity:.55}));edges.position.copy(chip.position);edges.rotation.copy(chip.rotation);level.add(edges);
      const led=new THREE.Mesh(new THREE.BoxGeometry(.2,.015,.025),new THREE.MeshBasicMaterial({color}));led.position.set(chip.position.x,chip.position.y+.1,chip.position.z);led.rotation.y=-angle;level.add(led);
     }
     const trace=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0,.05,0),new THREE.Vector3(Math.cos(angle)*distance,.05,Math.sin(angle)*distance)]);level.add(new THREE.Line(trace,new THREE.LineBasicMaterial({color,transparent:true,opacity:.3})));
    }
   });
   const spine=new THREE.Mesh(new THREE.CylinderGeometry(.055,.055,7.4,16),new THREE.MeshBasicMaterial({color:0xeab482,transparent:true,opacity:.8}));root.add(spine);
   const crystal=new THREE.Mesh(new THREE.OctahedronGeometry(.58),new THREE.MeshStandardMaterial({color:0xc1d9ff,emissive:0x588aca,emissiveIntensity:.6,metalness:.8,roughness:.13,wireframe:true}));crystal.position.y=4.05;root.add(crystal);
   const points=new Float32Array(240*3);for(let i=0;i<240;i++){points[i*3]=Math.sin(i*12.9898)*11;points[i*3+1]=Math.cos(i*4.1414)*7;points[i*3+2]=Math.sin(i*7.773)*9;}
   const dustGeometry=new THREE.BufferGeometry();dustGeometry.setAttribute("position",new THREE.BufferAttribute(points,3));scene.add(new THREE.Points(dustGeometry,new THREE.PointsMaterial({color:0x8faebf,size:.025,transparent:true,opacity:.55})));
   const packets:Three.Mesh[]=[];for(let i=0;i<22;i++){const dot=new THREE.Mesh(new THREE.SphereGeometry(.035,8,8),new THREE.MeshBasicMaterial({color:i%2?0x8bc8ea:0xffc389}));root.add(dot);packets.push(dot);}
   const resize=()=>{const width=element.clientWidth,height=element.clientHeight;renderer.setSize(width,height);camera.aspect=width/height;camera.position.z=width<500?14:11;camera.updateProjectionMatrix();};const observer=new ResizeObserver(resize);observer.observe(element);resize();
   const pointer=new THREE.Vector2();const raycaster=new THREE.Raycaster();let drag=false;let startX=0;let moved=false;let desiredRotation=0;let visible=true;
   const down=(event:PointerEvent)=>{drag=true;startX=event.clientX;moved=false;};
   const move=(event:PointerEvent)=>{if(!drag)return;const delta=event.clientX-startX;if(Math.abs(delta)>3)moved=true;desiredRotation+=delta*.007;startX=event.clientX;};
   const up=(event:PointerEvent)=>{drag=false;if(moved)return;const bounds=element.getBoundingClientRect();pointer.set((event.clientX-bounds.left)/bounds.width*2-1,-(event.clientY-bounds.top)/bounds.height*2+1);raycaster.setFromCamera(pointer,camera);const hit=raycaster.intersectObjects(hitMeshes,false)[0];if(hit)selectRef.current(Number(hit.object.userData.domain));};
   element.addEventListener("pointerdown",down);element.addEventListener("pointermove",move);element.addEventListener("pointerup",up);element.addEventListener("pointerleave",()=>{drag=false;});
   const visibility=new IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting??false;});visibility.observe(element);
   const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");let frame=0,last=0,elapsed=0;
   const draw=(now:number)=>{if(!alive)return;frame=requestAnimationFrame(draw);if(!visible||document.hidden||now-last<32)return;const delta=Math.min((now-last)/1000,.06);last=now;if(!pausedRef.current&&!reduced.matches){elapsed+=delta;if(!drag)desiredRotation+=delta*.09;}
    root.rotation.y+=(desiredRotation-root.rotation.y)*.07;crystal.rotation.y=elapsed*.4;
    rings.forEach((ring,i)=>{const chosen=i===activeRef.current;ring.scale.lerp(new THREE.Vector3(chosen?1.07:1,1,chosen?1.07:1),.06);highlights[i].opacity=chosen?1:.28;});
    packets.forEach((dot,i)=>{const t=(elapsed*.16+i/22)%1;const level=t*6;const radius=2.65-level*.13;const theta=t*Math.PI*8+i*.4;dot.position.set(Math.cos(theta)*radius,(level-3)*1.04+.1,Math.sin(theta)*radius);});renderer.render(scene,camera);
   };frame=requestAnimationFrame(draw);setState("ready");
   cleanup=()=>{cancelAnimationFrame(frame);observer.disconnect();visibility.disconnect();element.removeEventListener("pointerdown",down);element.removeEventListener("pointermove",move);element.removeEventListener("pointerup",up);scene.traverse(object=>{const mesh=object as Three.Mesh;if(mesh.geometry)mesh.geometry.dispose();if(mesh.material){const materials=Array.isArray(mesh.material)?mesh.material:[mesh.material];materials.forEach(material=>material.dispose());}});renderer.dispose();renderer.domElement.remove();};
  }).catch(()=>{if(alive)setState("fallback");});
  return()=>{alive=false;cleanup();};
 },[]);
 return <div className={`cx-webgl cx-webgl-${state}`} ref={host} role="group" aria-label="AI 工程七层三维模型，可拖动旋转；也可用下方按钮选择知识层">{state==="loading"&&<span className="cx-scene-state">正在构建三维知识模型…</span>}{state==="fallback"&&<span className="cx-scene-state">当前设备显示概览图。下方知识分层仍可正常浏览。</span>}</div>;
}
