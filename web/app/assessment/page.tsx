"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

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
    title: "就业底座营（u2）",
    blurb: "8 周补齐 AI 工程通识 + 工程训练，产出 2 个可写进简历的小项目。",
    price: "¥1,980 起",
  },
  "u3-employment-camp": {
    title: "就业实战营（u3）",
    blurb: "12 周做出带评估报告的作品集项目，含面试讲解与内推机会（不承诺结果）。",
    price: "¥4,980 起",
  },
};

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
          <h3>下一步怎么补</h3>
          {rec ? (
            <div className="course-card" style={{ marginTop: 14 }}>
              <div className="course-body">
                <h3>{rec.title} · 主推</h3>
                <p style={{ color: "var(--text-dim)", fontSize: 14 }}>{rec.blurb}</p>
                <p style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span className="buy-price">{rec.price}</span>
                  <Link href="/courses" className="btn btn-primary">查看课程</Link>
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
