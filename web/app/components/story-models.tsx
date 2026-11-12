"use client";
import {useEffect,useRef,useState} from "react";
import type * as Three from "three";
import type {StoryNode} from "@/lib/system-stories";

type Props={nodes:StoryNode[];activeNode:string;phase:string;color:string;paused:boolean;progress:number;onChoose:(id:string)=>void};
export function StoryModels({nodes,activeNode,phase,color,paused,progress,onChoose}:Props){
 const host=useRef<HTMLDivElement>(null);const values=useRef({activeNode,phase,color,paused,progress,onChoose});const [state,setState]=useState("loading");
 useEffect(()=>{values.current={activeNode,phase,color,paused,progress,onChoose};},[activeNode,phase,color,paused,progress,onChoose]);
 useEffect(()=>{
  const element=host.current;if(!element)return;let alive=true;let cleanup=()=>{};setState("loading");
  Promise.all([import("three"),import("three/addons/geometries/RoundedBoxGeometry.js"),import("three/addons/environments/RoomEnvironment.js")]).then(([T,{RoundedBoxGeometry},{RoomEnvironment}])=>{
   if(!alive)return;let renderer:Three.WebGLRenderer;
   try{renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:"low-power"});}catch{setState("fallback");return;}
   renderer.setPixelRatio(Math.min(devicePixelRatio,1.35));renderer.setClearColor(0xeff2f0,0);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;element.appendChild(renderer.domElement);renderer.domElement.setAttribute("aria-hidden","true");
   const scene=new T.Scene();const camera=new T.OrthographicCamera(-8,8,2.9,-2.9,.1,100);camera.position.set(0,8,13);camera.lookAt(0,0,0);
   const pmrem=new T.PMREMGenerator(renderer);const room=new RoomEnvironment();const environment=pmrem.fromScene(room,.05);scene.environment=environment.texture;room.dispose();pmrem.dispose();
   scene.add(new T.AmbientLight(0xffffff,1));const key=new T.DirectionalLight(0xfff2dc,3.1);key.position.set(-5,10,7);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-16;key.shadow.camera.right=16;key.shadow.camera.top=13;key.shadow.camera.bottom=-13;key.shadow.bias=-.0003;scene.add(key);const fill=new T.DirectionalLight(0xc6edff,1.7);fill.position.set(4,5,-5);scene.add(fill);
   const ground=new T.Mesh(new T.PlaneGeometry(90,90),new T.ShadowMaterial({color:0x29475a,opacity:.15}));ground.rotation.x=-Math.PI/2;ground.position.y=-.015;ground.receiveShadow=true;scene.add(ground);
   const groupMap=new Map<string,Three.Group>(),materials=new Map<string,Three.MeshPhysicalMaterial[]>(),rims=new Map<string,Three.MeshPhysicalMaterial>();const tiles:Three.MeshPhysicalMaterial[]=[];
   const createMaterial=(base:number,metal=.18,rough=.28,glass=false)=>new T.MeshPhysicalMaterial({color:base,metalness:metal,roughness:rough,clearcoat:.8,clearcoatRoughness:.17,transparent:glass,opacity:glass?.6:1,transmission:glass?.12:0});
   function material(id:string,base:number,metal=.18,glass=false){const result=createMaterial(base,metal,.28,glass);const list=materials.get(id)||[];list.push(result);materials.set(id,list);return result;}
   function block(g:Three.Group,size:[number,number,number],position:[number,number,number],mat:Three.Material,radius=.06){const mesh=new T.Mesh(new RoundedBoxGeometry(...size,3,Math.min(radius,...size.map(v=>v*.4))),mat);mesh.position.set(...position);mesh.castShadow=true;mesh.receiveShadow=true;g.add(mesh);return mesh;}
   function chip(g:Three.Group,id:string,offset=0,scale=1){const sub=new T.Group();sub.position.x=offset;sub.scale.setScalar(scale);g.add(sub);const white=material(id,0xe9f1ef),dark=material(id,0x123849,.58),metal=material(id,0x9bb5bb,.8),accent=material(id,0x238b95,.48);rims.set(id,accent);
    block(sub,[1.6,.15,1.25],[0,.1,0],dark);block(sub,[.92,.13,.86],[0,.25,0],metal);block(sub,[.72,.11,.67],[0,.37,0],accent);block(sub,[.44,.035,.4],[0,.445,0],white);
    for(let j=0;j<7;j++){const t=-.65+j*.215;block(sub,[.1,.06,.18],[t,.12,.69],metal,.025);block(sub,[.1,.06,.18],[t,.12,-.69],metal,.025);}
    for(let j=0;j<4;j++)block(sub,[.055,.018,.055],[-.22+j*.15,.472,.02],accent,.01);
   }
   for(const node of nodes){
    const group=new T.Group();group.userData.nodeId=node.id;group.scale.setScalar((node.scale??1)*1.28);scene.add(group);groupMap.set(node.id,group);
    const white=material(node.id,0xf3f3ed),dark=material(node.id,0x193c4b,.4),accent=material(node.id,0x329ca0,.45),copper=material(node.id,0xc39662,.72),glass=material(node.id,0x9fd3d0,.08,true);rims.set(node.id,accent);
    if(node.kind==="chip"||node.kind==="training"){
     if(node.kind==="chip")chip(group,node.id);else{chip(group,node.id,-.48,.72);chip(group,node.id,.48,.72);block(group,[.55,.055,.07],[0,.23,-.25],copper);}
    }else if(node.kind==="database"||node.kind==="cache"){
     const n=node.kind==="cache"?4:3;
     for(let j=0;j<n;j++){
      const disk=new T.Mesh(new T.CylinderGeometry(.55,.55,.19,48),j%2?dark:white);disk.position.y=.13+j*.25;disk.castShadow=true;disk.receiveShadow=true;group.add(disk);
      const ring=new T.Mesh(new T.TorusGeometry(.54,.018,8,48),accent);ring.rotation.x=Math.PI/2;ring.position.y=.23+j*.25;group.add(ring);
     }
     if(node.kind==="database")for(let j=0;j<2;j++){const page=block(group,[.53,.84,.09],[.39+j*.13,.75,-.28-j*.12],white);page.rotation.z=-.12;block(group,[.28,.035,.02],[.42+j*.13,.96,-.22-j*.12],accent,.01);}
    }else if(node.kind==="user"||node.kind==="answer"||node.kind==="terminal"||node.kind==="server"){
     const server=node.kind==="server";const wide=node.kind==="answer"||node.kind==="terminal";
     block(group,[wide?1.3:.9,server?1.35:1.18,.31],[0,server?.71:.65,0],server?dark:white,.09);
     const panel=block(group,[wide?1.08:.72,.86,.04],[0,.68,.18],node.kind==="answer"?white:dark,.035);panel.receiveShadow=false;
     const rows=server?4:node.kind==="user"?3:5;
     for(let j=0;j<rows;j++){block(group,[j===rows-1?.37:wide?.76:.45,.045,.025],[-.035,.96-j*.15,.21],server?(j%2?white:accent):j%2?accent:copper,.014);}
     block(group,[1.02,.08,.65],[0,.055,.04],dark,.05);
     if(node.kind==="answer"){const ring=new T.Mesh(new T.TorusGeometry(.17,.034,10,32),accent);ring.position.set(.35,1.25,.15);group.add(ring);}
    }else if(node.kind==="context"||node.kind==="dataset"){
     for(let j=2;j>=0;j--){const page=block(group,[.9,.1,1.1],[j*.14,.16+j*.19,-j*.09],j===0?white:glass);page.rotation.y=j*.11;
      for(let k=0;k<3;k++)block(group,[.56,.017,.06],[j*.14,.22+j*.19,-.3+k*.22-j*.09],k===1?accent:dark,.01);
     }
     block(group,[1.35,.08,1.5],[.14,.045,-.05],dark,.07);
    }else if(node.kind==="artifact"){
     block(group,[1.05,1.08,1.05],[0,.59,0],glass,.11);block(group,[1.19,.12,1.19],[0,.11,0],dark,.06);block(group,[1.14,.055,1.14],[0,1.12,0],copper,.04);
     for(let j=0;j<4;j++)block(group,[.7,.09,.68],[0,.28+j*.18,0],j%2?white:accent,.025);
    }else if(node.kind==="gate"){
     block(group,[1.4,.1,.75],[0,.05,0],dark);block(group,[.18,1.15,.24],[-.5,.65,0],white);block(group,[.18,1.15,.24],[.5,.65,0],white);block(group,[1.18,.2,.24],[0,1.18,0],accent);
     const seal=new T.Mesh(new T.TorusGeometry(.26,.065,12,48),accent);seal.position.set(0,.68,.04);group.add(seal);block(group,[.35,.08,.08],[0,.69,.07],copper).rotation.z=Math.PI/5;
    }else if(node.kind==="router"){
     block(group,[1.3,.23,1.05],[0,.17,0],white);block(group,[1.06,.04,.8],[0,.31,0],dark,.035);
     for(let j=0;j<3;j++)block(group,[.14,.04,.14],[-.32+j*.32,.35,.12],j===2?copper:accent,.025);
     block(group,[.07,.54,.07],[-.4,.62,-.3],copper,.02);block(group,[.07,.37,.07],[.4,.53,-.3],accent,.02);
    }else if(node.kind==="shield"){
     const shape=new T.Shape();shape.moveTo(-.53,.55);shape.lineTo(0,.78);shape.lineTo(.53,.55);shape.lineTo(.44,-.1);shape.quadraticCurveTo(.35,-.43,0,-.63);shape.quadraticCurveTo(-.35,-.43,-.44,-.1);shape.closePath();
     const shield=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:.16,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.04,bevelThickness:.04}),white);shield.position.y=.75;shield.castShadow=true;group.add(shield);
     block(group,[.46,.1,.07],[.02,.82,.22],accent).rotation.z=Math.PI/4;
    }
    if(node.id==="engine"){
     for(let j=0;j<6;j++){const tile=material(node.id,0x78c7b4,.35);block(group,[.11,.06,.22],[-.36+j*.14,.18,.94],tile,.02);tiles.push(tile);}
    }
   }
   const plane=new T.Plane(new T.Vector3(0,1,0),0);const ray=new T.Raycaster();const projected=new T.Vector3();
   function resize(){const area=host.current;if(!area)return;const w=area.clientWidth,h=area.clientHeight;if(!w||!h)return;renderer.setSize(w,h);camera.left=-2.9*w/h;camera.right=2.9*w/h;camera.updateProjectionMatrix();camera.updateMatrixWorld();for(const node of nodes){ray.setFromCamera(new T.Vector2(node.x/50-1,1-node.y/50),camera);ray.ray.intersectPlane(plane,projected);const group=groupMap.get(node.id)!;group.position.set(projected.x,0,projected.z);}}
   const observer=new ResizeObserver(resize);observer.observe(element);resize();
   let dragId:string|null=null,startX=0,moved=0,visible=true;
   const hit=(event:PointerEvent)=>{const bounds=element.getBoundingClientRect();ray.setFromCamera(new T.Vector2((event.clientX-bounds.left)/bounds.width*2-1,-(event.clientY-bounds.top)/bounds.height*2+1),camera);let object:Three.Object3D|undefined=ray.intersectObjects([...groupMap.values()],true)[0]?.object;while(object&&!object.userData.nodeId)object=object.parent??undefined;return object?.userData.nodeId as string|undefined;};
   const down=(e:PointerEvent)=>{dragId=hit(e)??null;startX=e.clientX;moved=0;if(dragId)renderer.domElement.setPointerCapture(e.pointerId);};
   const move=(e:PointerEvent)=>{if(!dragId)return;const delta=e.clientX-startX;moved+=Math.abs(delta);groupMap.get(dragId)!.rotation.y+=delta*.009;startX=e.clientX;};
   const up=(e:PointerEvent)=>{if(dragId&&moved<5)values.current.onChoose(dragId);dragId=null;if(renderer.domElement.hasPointerCapture(e.pointerId))renderer.domElement.releasePointerCapture(e.pointerId);};
   renderer.domElement.addEventListener("pointerdown",down);renderer.domElement.addEventListener("pointermove",move);renderer.domElement.addEventListener("pointerup",up);
   const visibility=new IntersectionObserver(items=>{visible=items[0]?.isIntersecting??false;});visibility.observe(element);
   let frame=0,last=0,time=0;const draw=(now:number)=>{if(!alive)return;frame=requestAnimationFrame(draw);if(!visible||document.hidden||now-last<40)return;const dt=Math.min((now-last)/1000,.06);last=now;const current=values.current;if(!current.paused)time+=dt;
    groupMap.forEach((group,id)=>{const chosen=id===current.activeNode;group.position.y+=( (chosen?.1:0)-group.position.y)*.12;const rim=rims.get(id);if(rim){rim.color.set(chosen?current.color:0x608e99);rim.emissive.set(chosen?current.color:0x000000);rim.emissiveIntensity=chosen?.12+Math.sin(time*3)*.035:0;}});
    tiles.forEach((tile,i)=>{const lit=current.phase==="prefill"?i<Math.ceil((current.paused&&current.progress===0?1:current.progress)*6):current.phase==="decode";tile.emissive.set(lit?0x2aa78e:0x000000);tile.emissiveIntensity=lit?.35:0;});renderer.render(scene,camera);
   };frame=requestAnimationFrame(draw);setState("ready");
   cleanup=()=>{cancelAnimationFrame(frame);observer.disconnect();visibility.disconnect();renderer.domElement.removeEventListener("pointerdown",down);renderer.domElement.removeEventListener("pointermove",move);renderer.domElement.removeEventListener("pointerup",up);const geometries=new Set<Three.BufferGeometry>(),mats=new Set<Three.Material>();scene.traverse(object=>{const mesh=object as Three.Mesh;if(mesh.geometry)geometries.add(mesh.geometry);if(mesh.material)(Array.isArray(mesh.material)?mesh.material:[mesh.material]).forEach(m=>mats.add(m));});geometries.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());key.shadow.map?.dispose();environment.dispose();renderer.dispose();renderer.domElement.remove();};
  }).catch(()=>{if(alive)setState("fallback");});
  return()=>{alive=false;cleanup();};
 },[nodes]);
 return <div className={`se-model-canvas se-model-${state}`} ref={host} data-renderer={state} aria-hidden="true">{state==="loading"&&<span>正在构建演示模型…</span>}{state==="fallback"&&<span>当前设备使用流程图模式，所有步骤仍可操作。</span>}</div>;
}
