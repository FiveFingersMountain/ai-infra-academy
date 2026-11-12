"use client";
import Link from "next/link";
import Image from "next/image";
import {programs} from "@/lib/academy";
import {courseImage,courseVisuals} from "@/lib/course-visuals";
import { useState } from "react";
const paths = [
  { label: "我会写代码，想进入 AI 工程", name: "从一个可交付作品开始", intro: "适合有编程基础的大学生、后端开发者。先补齐工程交付，再往模型服务或平台方向深入。", steps: [
    { title: "RAG 应用实战", text: "先做出检索与问答原型", href: "/courses/rag-production", time: "4 周建议路径" },
    { title: "AI 工程底座", text: "把原型变成可部署的服务", href: "/courses/u2-foundation-camp", time: "8 周" },
    { title: "作品集实战营", text: "用压测、故障与答辩证明能力", href: "/courses/u3-employment-camp", time: "12 周" },
  ] },
  { label: "我在做模型服务，想提性能", name: "用数据做一次真正的优化", intro: "适合已有 Python、Linux 与单卡部署经验的工程师。先找瓶颈，再讨论参数与架构。", steps: [
    { title: "建立可信基线", text: "免费样课：拆解一次推理请求", href: "/preview/p1-inference-specialty/inference-lifecycle", time: "35 分钟样课" },
    { title: "推理优化专题", text: "显存、调度、缓存、量化与成本", href: "/courses/p1-inference-specialty", time: "4 周" },
    { title: "生产级推理系统", text: "多卡、网关、容量与灰度发布", href: "/courses/p2-inference-system", time: "10 周" },
  ] },
  { label: "我负责平台，想把 GPU 管起来", name: "把算力变成可靠的平台能力", intro: "适合熟悉 Linux、Docker 和 Kubernetes 的平台工程师与 SRE。重点是资源、隔离、效率和恢复。", steps: [
    { title: "GPU 资源发现", text: "免费样课：设备如何成为可调度资源", href: "/preview/p3-platform-system/gpu-resource", time: "35 分钟样课" },
    { title: "GPU 算力平台", text: "多租户、共享、调度与可观测", href: "/courses/p3-platform-system", time: "10 周" },
    { title: "训练与 RL Infra", text: "达到先修要求后再深入分布式", href: "/courses/p4-training-rl-infra", time: "需先修评估" },
  ] },
];
export function PathFinder() {
  const [active,setActive] = useState(0); const path = paths[active];
  return <section className="ac-section container" id="paths"><div className="ac-section-top"><div><p className="ac-eyebrow">A PATH THAT FITS YOU</p><h2>从你的起点，走到下一站。</h2></div><Link href="/assessment" className="ac-text-link">不确定基础？做一次免费测评 →</Link></div><div className="ac-path-tabs" role="tablist" aria-label="选择学习起点">{paths.map((p,i) => <button key={p.label} role="tab" id={`path-tab-${i}`} aria-controls={`path-panel-${i}`} aria-selected={i === active} onClick={() => setActive(i)} onKeyDown={(e) => {if (["ArrowLeft","ArrowRight","Home","End"].includes(e.key)) {e.preventDefault(); const next = e.key === "Home" ? 0 : e.key === "End" ? 2 : (active + (e.key === "ArrowRight" ? 1 : 2)) % 3; setActive(next); document.getElementById(`path-tab-${next}`)?.focus();}}} tabIndex={i === active ? 0 : -1}>{p.label}</button>)}</div><div className="ac-path-panel" id={`path-panel-${active}`} role="tabpanel" aria-labelledby={`path-tab-${active}`}><div className="ac-path-intro"><span className="ac-tiny">YOUR LEARNING JOURNEY / 0{active+1}</span><h3>{path.name}</h3><p>{path.intro}</p><span className="ac-path-note">按能力衔接，可凭等价项目进入下一阶段。</span></div><ol className="ac-path-steps">{path.steps.map((s,i) => <li key={s.title}><span className="cx-path-thumb"><Image src={courseImage(programs.find(p=>s.href.includes(p.slug))?.sku??"p1")} alt="" fill sizes="72px"/><b>0{i+1}</b></span><div><span className="ac-tiny">{s.time}</span><h4><Link href={s.href}>{s.title} <span aria-hidden="true">↗</span></Link></h4><p>{s.text}</p></div></li>)}</ol></div></section>;
}
