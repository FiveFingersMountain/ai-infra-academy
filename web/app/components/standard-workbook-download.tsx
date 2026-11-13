"use client";
import {useEffect,useState} from "react";
import {api,localCoursePreviewEnabled,tokenStore} from "@/lib/client-api";

export function StandardWorkbookDownload({slug,publicUrl}:{slug:string;publicUrl?:string|null}){
 const [local,setLocal]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 useEffect(()=>{let active=true;localCoursePreviewEnabled().then(value=>{if(active)setLocal(value)});return()=>{active=false}},[]);
 async function download(){
  setMessage("");setBusy(true);
  try{
   const base=process.env.NEXT_PUBLIC_API_BASE_URL??"http://localhost:8000";
   let url=publicUrl;
   if(!url){
    if(local)url=`${base}/learning/local-preview/${encodeURIComponent(slug)}/workbook`;
    else{
     if(!tokenStore.get()){setMessage("登录后可下载已购课程讲义。前往本课免费目标地图，可先体验学习方式。");return;}
     const link=await api<{url:string}>(`/learning/coursepack/${encodeURIComponent(slug)}/download-link?edition=standard`,{method:"POST"});url=base+link.url;
    }
   }
   const anchor=document.createElement("a");anchor.href=url;anchor.referrerPolicy="no-referrer";anchor.download="";document.body.appendChild(anchor);anchor.click();anchor.remove();setMessage("已交给浏览器下载主线讲义；补充专题与完整原稿可在课程中继续阅读。");
  }catch(error){setMessage(error instanceof Error?error.message:"讲义下载失败，请稍后重试")}
  finally{setBusy(false)}
 }
 return <div className="cs-workbook"><button className="btn btn-ghost" disabled={busy} onClick={download}>{busy?"正在准备讲义…":"下载主线讲义 PDF ↓"}</button>{message&&<p role="status">{message}</p>}</div>;
}
