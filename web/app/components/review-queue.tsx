"use client";
import Link from "next/link";
import {useJourney,practiceSchedule,DAY} from "@/lib/journey-store";
import "./quick-diagnosis.css";
export function ReviewQueue(){
  const j=useJourney();
  if(!j)return <section className="qd-card qd-queue" aria-label="复习队列"><h2><span className="qd-queue-dot" aria-hidden="true"/>复习队列</h2><p className="qd-sub">正在读取本机的做题记录…</p></section>;
  const rows=Object.values(j.practice).map(r=>{const s=practiceSchedule(r);return {r,s,due:s.due<=Date.now()};}).sort((a,b)=>a.s.due-b.s.due);
  const due=rows.filter(x=>x.due);
  return <section className="qd-card qd-queue" aria-label="复习队列">
    <h2><span className="qd-queue-dot" aria-hidden="true"/>复习队列</h2>
    <p className="qd-sub">答错或需要巩固的题，按 1 / 3 / 7 / 14 天自动排队。隔天独立做对，才推进一轮。</p>
    <p className="qd-queue-count">{due.length>0?`${due.length} 题今天该复习 · `:""}共 {rows.length} 题在队列</p>
    {rows.length===0?<div className="qd-queue-empty"><p>还没有做题记录。</p><p>先做左侧 6 道自测，答错的题会出现在这里。<br/><Link href="#find-your-course">先选学习方向 →</Link> 或 <Link href="/assessment">做完整能力测评 →</Link></p></div>:
    <div className="qd-queue-list">
      {rows.slice(0,8).map(({r,s,due})=>{
        const days=Math.max(1,Math.ceil((s.due-Date.now())/DAY));
        const label=s.stage>=4?"已稳固 · 可随时重测":`第 ${s.stage+1} 轮 · 间隔 ${[1,1,3,7,14][s.stage]} 天`;
        return <div key={r.key} className={`qd-queue-item${due?" is-due":""}`}>
          <b><Link href={r.href}>{r.title}</Link></b>
          <span>{due?"今天该复习 · ":`下次复习 ${days} 天后 · `}{label}</span>
        </div>;})}
    </div>}
    <p className="qd-note">看过解析、用过提示或当天复做的作答，不计入独立通过；记录仅保存在本机浏览器，可随时重来自测。链接跳转到对应课程的公开页面。</p>
  </section>;
}
