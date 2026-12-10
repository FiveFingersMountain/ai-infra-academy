"use client";
import {useState} from "react";
import Link from "next/link";
import {programs,previewHref} from "@/lib/academy";
import {recordPractice,questionKey} from "@/lib/journey-store";
import "./quick-diagnosis.css";

type Q={id:string;prompt:string;options:{id:string;text:string}[];answer:string;explain:string;layer:string;layerTitle:string;sku:string};
const QUESTIONS:Q[]=[
 {id:"hw",prompt:"8 卡推理服务显存只用到 70%，却在高峰期 OOM。先查什么？",options:[{id:"a",text:"每张卡的显存分配、预留与碎片峰值"},{id:"b",text:"CPU 核心数与主频"},{id:"c",text:"磁盘 IOPS 与容量"},{id:"d",text:"前端页面加载速度"}],answer:"a",explain:"OOM 通常来自单卡的显存峰值或碎片，而不是总量。先看每张卡的实际分配、预留与峰值，再谈扩容。",layer:"hardware",layerTitle:"底层硬件",sku:"p3"},
 {id:"op",prompt:"模型推理变慢，怀疑瓶颈在访存。哪个证据最有说服力？",options:[{id:"a",text:"算子耗时里 Load/Store 数据搬运占比高"},{id:"b",text:"服务启动时间变长"},{id:"c",text:"日志里出现新的 WARNING"},{id:"d",text:"容器镜像体积变大"}],answer:"a",explain:"访存瓶颈要看计算里数据搬运指令与停等时间的占比；墙钟时间、日志和镜像体积都不能直接证明访存受限。",layer:"operators",layerTitle:"算子",sku:"u4"},
 {id:"inf",prompt:"大模型服务首字时延（TTFT）持续上涨，最先排查哪个？",options:[{id:"a",text:"请求排队、并发上限与 Prefill 争抢"},{id:"b",text:"模型参数量有没有变"},{id:"c",text:"前端框架版本"},{id:"d",text:"数据库索引是否缺失"}],answer:"a",explain:"TTFT 上涨首先看队列与调度：排队长度、并发上限、Prefill 与 Decode 的资源争抢，再看 KV Cache 命中。",layer:"inference",layerTitle:"推理框架",sku:"p1"},
 {id:"tr",prompt:"多卡训练中途失败，断点后无法继续，最可能缺什么？",options:[{id:"a",text:"可恢复的 Checkpoint 与一致的版本、路径记录"},{id:"b",text:"更大的训练数据集"},{id:"c",text:"更高的学习率"},{id:"d",text:"更长的日志输出"}],answer:"a",explain:"断点恢复依赖 Checkpoint 策略、保存路径、并行配置与代码版本一致。缺任何一项，都可能恢复失败或结果不可比。",layer:"training",layerTitle:"训练框架",sku:"p4"},
 {id:"ag",prompt:"让 Agent 调用外部工具前，必须先把什么定清楚？",options:[{id:"a",text:"工具权限、调用边界与失败回退"},{id:"b",text:"更漂亮的提示词"},{id:"c",text:"更大的上下文窗口"},{id:"d",text:"更多模型参数"}],answer:"a",explain:"工具调用先定权限与边界，再谈工作流、状态与评测。否则一次误调用就可能造成不可逆的副作用。",layer:"agents",layerTitle:"Agent 平台",sku:"u2"},
 {id:"app",prompt:"RAG 问答给出看似合理、却没有依据的回答。先查哪个环节？",options:[{id:"a",text:"检索召回与引用校验"},{id:"b",text:"页面字体与配色"},{id:"c",text:"服务器 CPU 占用"},{id:"d",text:"支付接口配置"}],answer:"a",explain:"没有依据的回答通常出在召回或引用校验：先看召回文档是否相关、回答是否逐句标注来源，再看生成阶段。",layer:"applications",layerTitle:"应用",sku:"rag"},
];

export function QuickDiagnosis(){
  const [step,setStep]=useState(0),[choice,setChoice]=useState<string|null>(null);
  const [answers,setAnswers]=useState<{q:Q;pick:string}[]>([]);
  const done=step>=QUESTIONS.length,q=QUESTIONS[step];
  function pick(optId:string){
    if(choice||done)return;
    const correct=optId===q.answer,p=programs.find(x=>x.sku===q.sku)??null;
    recordPractice(questionKey(q.prompt,q.options),{title:`${q.layerTitle} · 起点自测`,href:p?`/courses/${p.slug}`:"/courses",courseSlug:p?.slug??""},{correct,assisted:false,confidence:"sure",selection:[optId]});
    setChoice(optId);setAnswers(a=>[...a,{q,pick:optId}]);
  }
  function next(){setChoice(null);setStep(s=>s+1);}
  function reset(){setStep(0);setChoice(null);setAnswers([]);}
  const wrong=answers.filter(a=>a.pick!==a.q.answer),right=answers.length-wrong.length;
  const weak=wrong[0]?.q??null,weakProgram=weak?programs.find(p=>p.sku===weak.sku)??null:null;
  const perfect=done&&answers.length===QUESTIONS.length&&wrong.length===0;
  return <section className="qd-card" aria-labelledby="qd-title">
    <h2 id="qd-title">3 分钟自测：你现在的位置</h2>
    <p className="qd-sub">先在心里说清依据，再选答案。答错的题会自动进入右侧「复习队列」，按 1 / 3 / 7 / 14 天安排回看。</p>
    {!done?<>
      <div className="qd-progress" aria-hidden="true">{QUESTIONS.map((x,i)=>{const a=answers[i];return <i key={x.id} className={!a?"":a.pick===x.answer?"is-done":"is-wrong"}/>;})}</div>
      <p className="qd-q"><span aria-hidden="true">第 {step+1} 题 · </span>{q.prompt}</p>
      <div className="qd-options" role="group" aria-label="选项">
        {q.options.map(o=>{const revealed=choice!==null,isAnswer=o.id===q.answer,isPick=o.id===choice;
          return <button key={o.id} type="button" className={`qd-option${revealed&&isAnswer?" is-correct":revealed&&isPick?" is-wrong":""}`} disabled={revealed} onClick={()=>pick(o.id)} aria-pressed={isPick}><i>{o.id.toUpperCase()}</i><span>{o.text}</span></button>;})}
      </div>
      {choice!==null&&<div className={`qd-feedback ${choice===q.answer?"is-right":"is-wrong"}`} role="status"><b>{choice===q.answer?"判断正确":"先补这一层"}</b>{q.explain}</div>}
      {choice!==null&&<button type="button" className="qd-next" onClick={next}>{step===QUESTIONS.length-1?"查看自测结果 →":"下一题 →"}</button>}
    </>:<div className="qd-result">
      <p className="qd-score">{right}<small> / {QUESTIONS.length} 题判断正确</small></p>
      <div className="qd-chips">{QUESTIONS.map(x=>{const a=answers.find(v=>v.q.id===x.id);return <span key={x.id} className={`qd-chip ${a&&a.pick===x.answer?"is-ok":"is-gap"}`}>{x.layerTitle}</span>;})}</div>
      {perfect?<div className="qd-reco"><b>六层判断都已具备。建议直接读一节高阶样课，用真实任务确认深度。</b><Link className="btn btn-primary" href={previewHref(programs.find(p=>p.sku==="p4")!)}>读训练框架样课 ↗</Link></div>
        :weak&&weakProgram?<div className="qd-reco"><b>最需要先补：{weak.layerTitle}。推荐从这门课开始。</b><p style={{fontSize:12,color:"#546f80",lineHeight:1.8,marginBottom:10}}>{weakProgram.title} · {weakProgram.subtitle}</p><div className="ax-actions" style={{marginTop:0}}><Link className="btn btn-primary" href={`/courses/${weakProgram.slug}`}>查看课程 ↗</Link><Link className="btn btn-ghost" href={previewHref(weakProgram)}>先读免费样课</Link></div></div>
        :null}
      <p className="qd-note">自测只用于选择学习起点，不替代项目与实验的能力验收；答错或含糊的题已进入复习队列，隔天独立做对才会推进复习阶梯。</p>
      <button type="button" className="qd-replay" onClick={reset}>重新自测 ↻</button>
    </div>}
  </section>;
}
