"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { findProgram, previewHref, programUnits, units } from "@/lib/academy";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

interface QuizQuestion {
  id: number;
  dim: string;
  prompt: string;
  options: string[];
}

interface DimScore {
  key: string;
  label: string;
  ratio: number;
  band: string;
}

interface QuizReport {
  dims: DimScore[];
  gaps: { id: number; dim: string; point: string }[];
  portrait: string;
  recommend: string;
  alternative: string;
  disclaimer: string;
}

// course slug -> marketing card (matches courses/ catalog copy)
const COURSE_CARDS: Record<string, { title: string; blurb: string; price: string }> = {
  "g2-prep-camp": {
    title: "大学先修营（g2）",
    blurb: "4 周从零打底：Python、Linux、Git 与网络基础，为 AI 方向学习铺路。",
    price: "¥1,980 起",
  },
  "u2-foundation-camp": {
    title: "AI 工程底座",
    blurb: "8 周补齐 AI 工程通识 + 工程训练，产出 2 个可写进简历的小项目。",
    price: "¥1,980 起",
  },
  "u3-employment-camp": {
    title: "AI Infra 作品集实战营",
    blurb: "12 周建议路径，整合实验、评估与架构表达，形成可复查的作品集。",
    price: "¥4,980 起",
  },
};

// ---------------------------------------------------------------------------
// gap -> course / week / preview mapping (matches courses/ modules & syllabus)
// keyed by quiz question "point"; DIM_FIX is the fallback by dimension label
// ---------------------------------------------------------------------------
interface GapFix {
  slug: string; // course slug in academy.json
  week: string; // 第 X 周 / 方向与计划 / 第 X 章
  module: string; // week (module) title on the course syllabus
  unit: string; // key unit id of that week
  note: string;
}

const GAP_FIX: Record<string, GapFix> = {
  "Linux 进程与资源查看": {
    slug: "p3-platform-system",
    week: "第 1 周",
    module: "GPU 资源发现",
    unit: "gpu-resource",
    note: "平台工程的第一课：用 lspci / nvidia-smi / cgroup 看清节点上的资源与进程，把 Linux 直觉接到 GPU 上。",
  },
  "Python 切片语义": {
    slug: "p1-inference-specialty",
    week: "第 1 周",
    module: "请求生命周期与可信基线",
    unit: "benchmark-design",
    note: "压测与数据分析脚本全靠 Python 切片和数据清洗，p1 第 1 周就要用它整理时序数据。",
  },
  "Git 基本工作流": {
    slug: "p2-inference-system",
    week: "第 8 周",
    module: "灰度发布",
    unit: "slo-rollout",
    note: "发布、灰度与回滚就是 Git 工作流在生产里的放大版：第 8 周你会把版本与止损做成可回滚的流程。",
  },
  "网络基础常识": {
    slug: "p3-platform-system",
    week: "第 6 周",
    module: "数据、网络与异构适配",
    unit: "storage-network",
    note: "网络是平台的血脉：从 TCP 常识升级到存储通路与 IB/RoCE 带宽、误码证据链。",
  },
  "推理加速核心机制": {
    slug: "p1-inference-specialty",
    week: "第 1 周",
    module: "请求生命周期与可信基线",
    unit: "inference-lifecycle",
    note: "推理加速的起点不是调参，而是看懂排队、Prefill 与 Decode——这一节正是免费样课。",
  },
  "训练显存构成": {
    slug: "p4-training-rl-infra",
    week: "第 2 周",
    module: "显存状态",
    unit: "training-memory",
    note: "为什么能推理却不能训练？p4 第 2 周用状态分片把显存账算清楚，样课可直接读（正式课程需先修评估）。",
  },
  "RAG 文档分块动机": {
    slug: "rag-production",
    week: "第 2 章",
    module: "检索质量三件套",
    unit: "rag-06",
    note: "分块决定召回上限：RAG 第 2 章用三种分块策略做对照，从第 1 章起就有免费样课可先读。",
  },
  "容器故障排查路径": {
    slug: "p3-platform-system",
    week: "第 2 周",
    module: "Kubernetes 资源语义",
    unit: "k8s-service",
    note: "容器排障先看 Pod 事件、探针与资源语义，把“重启即修复”换成证据链。",
  },
  "方向判断：推理 vs 平台": {
    slug: "u1-job-map",
    week: "方向与计划",
    module: "方向地图",
    unit: "direction-map",
    note: "方向不靠猜：u1 的方向地图把应用、推理、平台、训练的任务与先修放在一张图上，免费可读。",
  },
  "方向判断：平台调度": {
    slug: "p3-platform-system",
    week: "第 5 周",
    module: "调度与抢占",
    unit: "scheduling",
    note: "平台调度看队列、配额与抢占边界：第 5 周用队列等待与回收记录做判断依据。",
  },
  "项目指标意识": {
    slug: "p1-inference-specialty",
    week: "第 1 周",
    module: "请求生命周期与可信基线",
    unit: "benchmark-design",
    note: "没有基线的项目没有说服力：先定义 TTFT / TPOT / P95 的可信口径，再谈优化。",
  },
  "Bad case 定位方法论": {
    slug: "p2-inference-system",
    week: "第 9 周",
    module: "故障与成本",
    unit: "incident-drill",
    note: "Bad case 是证据链问题：第 9 周把故障复盘做成 Runbook，从现象追到根因。",
  },
};

const DIM_FIX: Record<string, GapFix> = {
  "工程底座": {
    slug: "p3-platform-system",
    week: "第 1 周",
    module: "GPU 资源发现",
    unit: "gpu-resource",
    note: "先补资源与排障底子，再看平台里如何把资源变成可调度的能力。",
  },
  "AI 通识": {
    slug: "p1-inference-specialty",
    week: "第 1 周",
    module: "请求生命周期与可信基线",
    unit: "inference-lifecycle",
    note: "从一次推理请求看懂 Prefill、Decode 与 KV，再深入显存、缓存与量化。",
  },
  "方向认知": {
    slug: "u1-job-map",
    week: "方向与计划",
    module: "方向地图",
    unit: "direction-map",
    note: "先把四个方向的任务与先修放上同一张图，再决定深入哪条路径。",
  },
  "项目与表达": {
    slug: "p2-inference-system",
    week: "第 10 周",
    module: "系统答辩",
    unit: "architecture-defense",
    note: "把测量、优化与故障串成一份能被追问的工程决策包。",
  },
};

// link directly to the week's own unit when it is publicly previewable,
// otherwise fall back to the course's free preview lesson / course page
function gapHref(slug: string, unitId: string): string {
  const p = findProgram(slug);
  if (!p) return "/courses";
  const u = units[unitId];
  if (u?.free && programUnits(p).some((x) => x.id === unitId)) {
    return `/preview/${p.slug}/${unitId}`;
  }
  return previewHref(p);
}

export default function AssessmentPage() {
  const [questions, setQuestions] = useState<QuizQuestion[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [step, setStep] = useState(0); // index into questions
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [report, setReport] = useState<QuizReport | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch(`${API_BASE}/assessment/questions`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`请求失败（${r.status}）`))))
      .then(setQuestions)
      .catch((e) => setLoadError(e instanceof Error ? e.message : "加载失败"));
  }, []);

  const current = questions?.[step];
  const total = questions?.length ?? 0;
  const answeredCount = Object.keys(answers).length;

  const submit = useCallback(async () => {
    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/assessment/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers }),
      });
      if (!res.ok) throw new Error(`请求失败（${res.status}）`);
      setReport(await res.json());
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : "提交失败");
    } finally {
      setSubmitting(false);
    }
  }, [answers]);

  // --- report view ---------------------------------------------------------
  if (report) {
    const rec = COURSE_CARDS[report.recommend];
    const alt = COURSE_CARDS[report.alternative];
    const recProgram = findProgram(report.recommend);
    const recPreview = recProgram ? previewHref(recProgram) : null;
    return (
      <section className="container" style={{ maxWidth: 760, padding: "56px 24px" }}>
        <h1>你的测评报告</h1>
        <p className="see-all" style={{ margin: "12px 0 24px" }}>
          画像：{report.portrait}
        </p>

        <div className="panel">
          <h3>四维能力概览</h3>
          <div style={{ display: "grid", gap: 14, marginTop: 14 }}>
            {report.dims.map((d) => (
              <div key={d.key}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}>
                  <span>{d.label}</span>
                  <span className={`badge-${d.ratio >= 0.6 ? "free" : "lock"}`}>{d.band}</span>
                </div>
                <div className="quiz-meter">
                  <div className="quiz-meter-fill" style={{ width: `${Math.round(d.ratio * 100)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="panel" style={{ marginTop: 20 }}>
          <h3>你的缺口 Top3（错了才最有价值）</h3>
          <ol style={{ margin: "12px 0 0", paddingLeft: 22, lineHeight: 2 }}>
            {report.gaps.map((g) => (
              <li key={g.id}>
                <strong>{g.point}</strong>
                <span style={{ color: "var(--text-dim)" }}> · {g.dim}</span>
              </li>
            ))}
            {!report.gaps.length && <li>全部答对——试试更高阶的实战营测评（联系顾问获取）。 </li>}
          </ol>
        </div>

        <div className="panel" style={{ marginTop: 20 }}>
          <h3>缺口怎么补：对应课程、周次与免费试听</h3>
          <p style={{ color: "var(--text-dim)", fontSize: 13, margin: "2px 0 0" }}>
            每个缺口都指向一门具体课程的第几周；标“免费试听”的可以先读样课再决定投入。
          </p>
          <ol style={{ margin: "16px 0 0", paddingLeft: 0, listStyle: "none", display: "grid", gap: 14 }}>
            {report.gaps.map((g) => {
              const fix = GAP_FIX[g.point] ?? DIM_FIX[g.dim];
              const p = fix ? findProgram(fix.slug) : undefined;
              if (!fix || !p) {
                return (
                  <li key={g.id} className="course-card" style={{ padding: "14px 16px", margin: 0 }}>
                    <strong>{g.point}</strong>
                    <span style={{ color: "var(--text-dim)", marginLeft: 6, fontSize: 12.5 }}>· {g.dim}</span>
                    <p style={{ color: "var(--text-dim)", fontSize: 13, margin: "8px 0 0" }}>
                      联系课程顾问获取这条缺口的完整补法。
                    </p>
                  </li>
                );
              }
              const href = gapHref(fix.slug, fix.unit);
              const previewable = href.startsWith("/preview");
              return (
                <li key={g.id} className="course-card" style={{ padding: "14px 16px", margin: 0 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
                    <strong>{g.point}</strong>
                    <span style={{ color: "var(--text-dim)", fontSize: 12, whiteSpace: "nowrap" }}>{g.dim}</span>
                  </div>
                  <p style={{ margin: "8px 0 0", fontSize: 13.5, lineHeight: 1.7 }}>
                    补法：<b>{p.title}</b> · {p.modules.find(m=>m.units.includes(fix.unit))?.title ?? "配套专题"} · {units[fix.unit]?.title ?? fix.module}
                    <span style={{ color: "var(--text-dim)" }}>（{p.weeks}）</span>
                  </p>
                  <p style={{ color: "var(--text-dim)", fontSize: 12.5, margin: "6px 0 0", lineHeight: 1.7 }}>{fix.note}</p>
                  <p style={{ display: "flex", gap: 16, margin: "10px 0 0", alignItems: "center" }}>
                    {previewable ? (
                      <Link href={href} className="btn btn-ghost" style={{ padding: "6px 14px", fontSize: 12.5 }}>
                        免费试听 → 
                      </Link>
                    ) : (
                      <Link href={`/courses/${p.slug}`} className="btn btn-ghost" style={{ padding: "6px 14px", fontSize: 12.5 }}>
                        去这门课 →
                      </Link>
                    )}
                    <Link href={`/courses/${p.slug}#syllabus`} style={{ fontSize: 12.5 }}>
                      看完整大纲 →
                    </Link>
                  </p>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="panel" style={{ marginTop: 20 }}>
          <h3>下一步怎么补</h3>
          {rec ? (
            <div className="course-card" style={{ marginTop: 14 }}>
              <div className="course-body">
                <h3>{rec.title} · 主推</h3>
                <p style={{ color: "var(--text-dim)", fontSize: 14 }}>{rec.blurb}</p>
                <p style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                  <span className="buy-price">{rec.price}</span>
                  <span style={{ display: "flex", gap: 8 }}>
                    {recPreview?.startsWith("/preview") && (
                      <Link href={recPreview} className="btn btn-ghost">免费试听 →</Link>
                    )}
                    <Link href={`/courses/${report.recommend}`} className="btn btn-primary">查看课程</Link>
                  </span>
                </p>
              </div>
            </div>
          ) : (
            <p style={{ marginTop: 12 }}>联系课程顾问获取个性化路线（方向 B 训练 Infra 需技术面评估）。</p>
          )}
          {alt && alt !== rec && (
            <p style={{ color: "var(--text-dim)", fontSize: 13.5, marginTop: 12 }}>
              备选：{alt.title} —— {alt.blurb}
            </p>
          )}
          <p style={{ color: "var(--text-dim)", fontSize: 12.5, marginTop: 16 }}>{report.disclaimer}</p>
        </div>

        <div style={{ display: "flex", gap: 12, marginTop: 24 }}>
          <button
            className="btn btn-ghost"
            onClick={() => {
              setReport(null);
              setStep(0);
              setAnswers({});
            }}
          >
            重新测评
          </button>
          <Link href="/courses" className="btn btn-primary">浏览全部课程</Link>
        </div>
      </section>
    );
  }

  // --- quiz view -----------------------------------------------------------
  if (loadError) {
    return (
      <section className="container" style={{ maxWidth: 640, padding: "56px 24px" }}>
        <p className="form-error" role="alert">测评加载失败：{loadError}</p>
        <Link href="/" className="btn btn-ghost">返回首页</Link>
      </section>
    );
  }

  return (
    <section className="container" style={{ maxWidth: 640, padding: "56px 24px" }}>
      <h1>10 分钟 AI 工程能力测评</h1>
      <p style={{ color: "var(--text-dim)", margin: "12px 0 24px" }}>
        12 道题测出你的工程底座、AI 通识与项目表达水平，答完立刻看到能力画像和补课建议。
        免费无需注册。
      </p>

      {!questions ? (
        <p className="empty-hint" role="status">加载题目中…</p>
      ) : (
        <>
          <div className="quiz-progress" role="status" aria-label={`第 ${step + 1} 题，共 ${total} 题`}>
            第 {step + 1} / {total} 题 · 已答 {answeredCount}
          </div>
          <div className="quiz-meter" style={{ marginBottom: 20 }}>
            <div className="quiz-meter-fill" style={{ width: `${(step / total) * 100}%` }} />
          </div>

          {current && (
            <div className="panel">
              <h3>{current.prompt}</h3>
              <div style={{ display: "grid", gap: 10, marginTop: 16 }}>
                {current.options.map((opt, i) => (
                  <button
                    key={i}
                    className={`quiz-option ${answers[current.id] === i ? "quiz-option-active" : ""}`}
                    onClick={() => {
                      setAnswers((prev) => ({ ...prev, [current.id]: i }));
                      if (step < total - 1) setStep(step + 1);
                    }}
                  >
                    {String.fromCharCode(65 + i)}. {opt}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div style={{ display: "flex", gap: 12, marginTop: 20 }}>
            <button className="btn btn-ghost" onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0}>
              ← 上一题
            </button>
            {step < total - 1 ? (
              <button
                className="btn btn-primary"
                onClick={() => setStep(step + 1)}
                disabled={answers[current?.id ?? 0] === undefined}
              >
                下一题 →
              </button>
            ) : (
              <button className="btn btn-primary" onClick={submit} disabled={submitting || answeredCount === 0}>
                {submitting ? "生成报告中…" : "提交并查看报告"}
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
