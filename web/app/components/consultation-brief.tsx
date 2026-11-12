"use client";
import { useState } from "react";
export function ConsultationBrief({email}:{email?:string}){
  const [goal,setGoal]=useState("");const [background,setBackground]=useState("");const [status,setStatus]=useState("");
  const content=`课程咨询清单\n目标：${goal}\n已有经验：${background}\n希望确认：先修要求、实际班期、讲师、交付服务、价格、访问期与退款规则。\n`;
  async function copy(){try{await navigator.clipboard.writeText(content);setStatus("咨询清单已复制。此操作不会提交个人信息。");}catch{setStatus("复制未获浏览器允许，可手动选中输入内容保留。");}}
  return <div className="ac-project-brief"><h3>先整理你的学习需求</h3><p>填写后可复制清单，用于报名前确认。内容只在当前页面内处理。</p><label className="ac-note-label">想解决的具体问题<textarea value={goal} onChange={e=>setGoal(e.target.value)} placeholder="例如：单卡推理并发不稳，想学会建立压测与容量方案" maxLength={2000}/></label><label className="ac-note-label">已有经验与每周可投入时间<textarea value={background} onChange={e=>setBackground(e.target.value)} placeholder="例如：两年后端经验，做过 Docker 部署，每周 6 小时" maxLength={2000}/></label><div className="ac-reading-tools"><button className="btn btn-primary" onClick={copy} disabled={!goal.trim()}>复制咨询清单</button>{email&&<a className="btn btn-ghost" href={`mailto:${email}?subject=${encodeURIComponent("AI 工程课程咨询")}&body=${encodeURIComponent(content)}`}>通过邮箱咨询 ↗</a>}</div><p role="status" className="ac-reading-status">{status}</p></div>;
}
