"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { practiceHref, type GuidedPractice } from "@/lib/learning-paths";
import { BrandMark } from "./brand-mark";

const stages = [
    { id: "source", label: "原始材料" },
    { id: "result", label: "交付成果" },
    { id: "check", label: "核验与复用" },
] as const;

type Stage = (typeof stages)[number]["id"];

export function MeetingWorkSample({ practice }: { practice: GuidedPractice }) {
    const [stage, setStage] = useState<Stage>("result");
    const [choice, setChoice] = useState<number | null>(null);
    const moveToQuestion = useRef(false);
    const question = useRef<HTMLParagraphElement>(null);
    const confirmed = choice === practice.check.answer;
    useEffect(() => {
        if (stage === "check" && moveToQuestion.current) {
            question.current?.focus();
            moveToQuestion.current = false;
        }
    }, [stage]);
    const csv = [
        ["任务", "负责人", "截止日期", "证据原句"],
        ["发送报价初稿", "李岚", "6 月 18 日", practice.source.lines[0]],
        ["汇总试点反馈", "陈宇", "待确认", practice.source.lines[1]],
        ["确认客户沟通负责人", "待确认", "待确认", practice.source.lines[2]],
    ].map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(",")).join("\r\n");

    return (
        <section className="hb-work-sample" id="try-a-task" tabIndex={-1} aria-labelledby="hb-sample-title">
            <div className="hb-work-heading">
                <span className="hb-mark"><BrandMark /></span>
                <div><p>免费练习 · 示例材料</p><h2 id="hb-sample-title">核对一份会议行动清单</h2></div>
            </div>
            <div className="hb-work-stages" role="group" aria-label="查看练习材料">
                {stages.map(({ id, label }) => (
                    <button key={id} type="button" aria-pressed={stage === id} aria-controls="hb-work-content" onClick={() => setStage(id)}>{label}</button>
                ))}
            </div>
            <div className="hb-work-content" id="hb-work-content">
                {stage !== "check" && (
                    <div className="hb-work-evidence">
                        <span>{stage === "source" ? practice.source.title : "会议原话"}</span>
                        {stage === "source"
                            ? <ul>{practice.source.lines.map((line) => <li key={line}>{line}</li>)}</ul>
                            : <blockquote>{practice.source.lines[1]}</blockquote>}
                    </div>
                )}
                {stage === "result" && (
                    <div className="hb-work-draft">
                        <div><span>{confirmed ? "已核验的行动项" : "AI 草稿 · 待核验"}</span><strong>陈宇汇总试点反馈</strong></div>
                        <button className={confirmed ? "hb-status-pass" : "hb-status-warn"} type="button" onClick={() => { moveToQuestion.current = true; setStage("check"); }} aria-label={confirmed ? "查看待确认日期的核验依据" : "核验 AI 填写的截止日期 6 月 18 日"}>
                            {confirmed ? "日期待确认" : "6 月 18 日 ↗"}
                        </button>
                    </div>
                )}
                {stage === "check" && (
                    <div>
                        <blockquote className="hb-review-quote">{practice.source.lines[1]}</blockquote>
                        <p className="hb-work-question" tabIndex={-1} ref={question}>{practice.check.question}</p>
                        <div className="hb-work-options">
                            <button type="button" className="btn btn-ghost" onClick={() => setChoice(0)}>沿用 6 月 18 日</button>
                            <button type="button" className="btn btn-ghost" onClick={() => setChoice(practice.check.answer)}>标为待确认</button>
                        </div>
                        {choice !== null && (
                            <p className={confirmed ? "hb-work-feedback hb-status-pass" : "hb-work-feedback hb-status-warn"} role="status">
                                <strong>{confirmed ? "核验通过。" : "再对照原话。"}</strong> {practice.check.explanation}
                            </p>
                        )}
                    </div>
                )}
            </div>
            <div className="hb-work-footer">
                <Link href={practiceHref(practice.slug)} className="hb-text-link">做完整样课 <span aria-hidden="true">→</span></Link>
                {confirmed && <a className="hb-text-link" download="HoBel-会议行动清单.csv" href={`data:text/csv;charset=utf-8,${encodeURIComponent("\uFEFF" + csv)}`}>下载示例清单 <span aria-hidden="true">↓</span></a>}
                {stage === "result" && !confirmed && <span>点日期，核对原话</span>}
            </div>
        </section>
    );
}
