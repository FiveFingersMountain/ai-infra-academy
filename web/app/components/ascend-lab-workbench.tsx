"use client";

import Link from "next/link";
import {useState} from "react";
import lab from "@/content/p1-ascend-lab.json";

const tracks=[
 {id:"A",title:"无卡验证",status:"本机协议与工具已验证",description:"Python 标准库验证计量，运行构造案例，完成问题卡。无需 NPU、模型下载或 API Key。",command:"python run_lab.py",files:["逐请求协议记录","合成比较与三个诊断案例","一页决定与自检"],href:"/preview/p1-inference-specialty/p1-lab-02"},
 {id:"B",title:"昇腾实测",status:"环境模板 · 待真实 NPU 验收",description:"在已配置的昇腾服务上冻结环境、验证 usage、采集重复基线、执行质量规则并做单变量对照。",command:"python environment.py plan --profile profiles/ascend-a2.json",files:["实际环境清单与启动日志","三轮原始请求与指标窗口","质量、费用与对照报告"],href:"/learn/p1-inference-specialty?unit=p1-lab-04"},
 {id:"C",title:"独立迁移",status:"更换环境后重新验收",description:"复制新档案更换卡型、模型或引擎；复用计量与证据方法，重新核对接口、质量和性能。",command:"python environment.py plan --profile profiles/compatible-service.json",files:["新旧环境差异表","重新验收记录与新基线","可反证的迁移结论"],href:"/learn/p1-inference-specialty?unit=p1-lab-08"}
];

export function AscendLabWorkbench({mode}:{mode:"environment"|"diagnostic"}){
 const [track,setTrack]=useState("A"),[caseIndex,setCaseIndex]=useState(0),[choice,setChoice]=useState<string|null>(null);
 if(mode==="environment"){
  const active=tracks.find(t=>t.id===track)!;
  return <section className="al-workbench" aria-label="分级实训与可替换环境"><p className="ac-eyebrow">ASCEND ENGINEERING / METHODS STAY. ENVIRONMENTS CHANGE.</p><h2>从无卡验证，到昇腾实测，再独立迁移。</h2><p>学习方法与环境配置分开管理。先选完成档位，再按对应证据验收；环境模板不代表已做设备实测。</p><div className="al-track-buttons">{tracks.map(t=><button key={t.id} aria-pressed={track===t.id} onClick={()=>setTrack(t.id)}><b>{t.id}</b><span>{t.title}<small>{t.status}</small></span></button>)}</div><div className="al-track-detail" aria-live="polite"><div><span className="al-status">{active.status}</span><h3>{active.title} · 交付什么？</h3><p>{active.description}</p><ul>{active.files.map(f=><li key={f}>{f}</li>)}</ul><pre><code>{active.command}</code></pre><p className="al-small">命令在下载的实训包中运行。部署、环境更新与采集步骤见 ASCEND_RUNBOOK.md。</p><Link href={active.href}>查看这一档的课程步骤 ↗</Link></div><aside><h3>当前昇腾参考档案</h3><dl><div><dt>目标设备</dt><dd>{lab.reference.device}</dd></div><div><dt>CANN</dt><dd>{lab.reference.cann}</dd></div>{Object.entries(lab.reference.packages).map(([name,version])=><div key={name}><dt>{name}</dt><dd>{version}</dd></div>)}<div><dt>冒烟模型</dt><dd>{lab.reference.model}</dd></div></dl><p className="al-small">参考组查询于 {lab.reference.checkedAt}。实际卡型、内存、驱动、固件、镜像 digest 与模型 revision 须填写并核对；包版本检查不能代替设备和业务验收。</p><a href={lab.reference.matrix} target="_blank" rel="noreferrer">核对官方兼容矩阵 ↗</a></aside></div></section>;
 }
 const current=lab.diagnostic.cases[caseIndex],selected=current.choices.find(c=>c.id===choice);
 return <section className="al-workbench al-diagnostic" aria-label="故障诊断训练"><p className="ac-eyebrow">OBSERVE → HYPOTHESIZE → DISPROVE → VERIFY</p><h2>看到现象之后，你会先检查什么？</h2><p className="al-source">{lab.diagnostic.note}</p><div className="al-case-buttons">{lab.diagnostic.cases.map((c,i)=><button key={c.id} aria-pressed={caseIndex===i} onClick={()=>{setCaseIndex(i);setChoice(null)}}>案例 {i+1} · {c.title}</button>)}</div><article><h3>{current.title}</h3><p>{current.symptom}</p><ol className="al-evidence">{current.evidence.map(e=><li key={e.label}><strong>{e.label}</strong><span>{e.detail}</span></li>)}</ol><p><strong>选择下一项检查，再展开诊断思路。</strong></p><div className="al-choices">{current.choices.map(c=><button key={c.id} aria-pressed={choice===c.id} onClick={()=>setChoice(c.id)}>{c.text}</button>)}</div>{selected&&<div className="al-feedback" role="status" data-correct={choice===current.best}>{selected.feedback}</div>}<details className="tl-answer"><summary>展开参考诊断与反证条件</summary><p>{current.answer}</p><p><strong>反证：</strong>{current.counterfactual}</p></details><p className="al-small">原始教学片段在实训包 cases 目录。请先写自己的问题卡；真实 NPU 故障还需实际观测与复现实验。</p></article></section>;
}
