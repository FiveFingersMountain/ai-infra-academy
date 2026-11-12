"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {localCoursePreviewEnabled} from "@/lib/client-api";

export function LocalCourseNotice({slug}:{slug?:string}){
 const [enabled,setEnabled]=useState(false);
 useEffect(()=>{let active=true;localCoursePreviewEnabled().then(value=>{if(active)setEnabled(value);});return()=>{active=false;};},[]);
 if(!enabled)return null;
 return <div className="container ac-local-course-notice" role="status"><div><strong>本地课程调试</strong><span>全部章节可直接阅读，无需登录或购买。</span></div><Link className="btn btn-primary" href={slug?`/learn/${slug}`:"/learn"}>{slug?"查看这门课的全部章节 →":"打开全部课程 →"}</Link></div>;
}
