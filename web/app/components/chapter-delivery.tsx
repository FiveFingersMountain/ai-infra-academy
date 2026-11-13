"use client";
import Image from "next/image";
import {useState} from "react";
import catalog from "@/content/chapter-delivery.json";
import {api,localCoursePreviewEnabled,tokenStore} from "@/lib/client-api";

type Chapter={uid:string;title:string;role:string;image:string|null;kit:string|null;fullKit:boolean;caption:string;courses:{slug:string;sku:string;title:string}[]};
const chapters=catalog.chapters as Chapter[];
export function ChapterDelivery({uid}:{uid:string}){
 const chapter=chapters.find(c=>c.uid===uid),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 if(!chapter)return null;
 async function fullDownload(){
  if(!chapter)return;setBusy(true);setMessage("");
  try{
   const pathSlug=window.location.pathname.split('/')[2];const course=chapter.courses.find(c=>c.slug===pathSlug)??chapter.courses[0];
   const base=process.env.NEXT_PUBLIC_API_BASE_URL??"http://localhost:8000";let url:string;
   if(await localCoursePreviewEnabled())url=`${base}/learning/local-preview/${encodeURIComponent(course.slug)}/chapter/${encodeURIComponent(uid)}`;
   else{
    if(!tokenStore.get()){setMessage("登录已购课程后可下载本章完整讲义、图与实验。独立起始包可先免费运行。");return;}
    const signed=await api<{url:string}>(`/learning/coursepack/${encodeURIComponent(course.slug)}/download-link?edition=chapter&unit=${encodeURIComponent(uid)}`,{method:"POST"});url=base+signed.url;
   }
   const a=document.createElement('a');a.href=url;a.referrerPolicy='no-referrer';a.download='';document.body.append(a);a.click();a.remove();setMessage("已交给浏览器下载。请按包内说明先预测，再运行并保留原始结果。");
  }catch(e){setMessage(e instanceof Error?e.message:"下载失败，请重新尝试。")}
  finally{setBusy(false)}
 }
 return <section className="cc-delivery" aria-label="本章系统图与独立交付"><div className="cc-heading"><span>READ THE SYSTEM · RUN THE CHAPTER</span>{chapter.image&&<a href={chapter.image} target="_blank" rel="noreferrer">打开原图 ↗</a>}</div>{chapter.image&&<figure><a href={chapter.image} target="_blank" rel="noreferrer"><Image unoptimized src={chapter.image} alt={chapter.title+"：技术部件、工作流、失败分支与验收证据"} width={1672} height={941}/></a><figcaption>{chapter.caption}</figcaption></figure>}<div className="cc-downloads">{chapter.kit&&<a className="btn btn-ghost" href={chapter.kit} download>下载本章独立实训包 ↓</a>}{chapter.fullKit&&<button className="btn btn-primary" onClick={fullDownload} disabled={busy}>{busy?"正在准备…":"下载本章完整交付包 ↓"}</button>}</div><p className="cc-start">解压后运行 <code>python run_chapter.py</code>。每次新建输出目录，核对 baseline、fault、transfer；程序不替你填写工程决定。</p>{message&&<p className="cc-message" role="status">{message}</p>}</section>;
}
