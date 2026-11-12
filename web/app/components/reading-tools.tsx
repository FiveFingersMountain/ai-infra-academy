"use client";
import { useEffect, useState } from "react";
export function ReadingTools({unitId}:{unitId:string}) {
  const [done,setDone]=useState(false);const [note,setNote]=useState("");const [status,setStatus]=useState("");
  const key=`academy-reading:${unitId}`;
  useEffect(()=>{setDone(false);setNote("");setStatus("");try{const value=JSON.parse(localStorage.getItem(key)||"{}");setDone(Boolean(value.done));setNote(typeof value.note==="string"?value.note:"");}catch{setStatus("浏览器存储不可用；仍可正常阅读与打印。");}},[key]);
  function save(nextDone:boolean,nextNote:string){setDone(nextDone);setNote(nextNote);try{localStorage.setItem(key,JSON.stringify({done:nextDone,note:nextNote}));setStatus("已保存到当前浏览器。此记录不计入正式课程考核。");}catch{setStatus("浏览器未允许保存，请复制笔记自行保留。");}}
  return <><div className="ac-reading-tools"><button className="btn btn-primary" onClick={()=>save(!done,note)}>{done?"✓ 已读完本节（点击撤销）":"标记本节已读"}</button><button className="btn btn-ghost" onClick={()=>window.print()}>打印 / 保存 PDF</button></div><label className="ac-note-label">用自己的话写下：原理是什么、如何验证、还有什么不确定？<textarea value={note} maxLength={12000} onChange={e=>save(done,e.target.value)} placeholder="笔记仅保存在当前浏览器，不会上传。"/></label><p className="ac-reading-status" role="status">{status||"笔记与已读状态仅保存在当前浏览器。"}</p></>;
}
