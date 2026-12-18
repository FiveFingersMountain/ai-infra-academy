"use client";

import { useState } from "react";
import Link from "next/link";
import { supportHref } from "@/lib/support";

export function ConsultationBrief({ email, variant = "course" }: { email?: string; variant?: "course" | "team" }) {
    const team = variant === "team";
    const [goal, setGoal] = useState("");
    const [background, setBackground] = useState("");
    const [track, setTrack] = useState("业务流程试点");
    const [status, setStatus] = useState("");
    const [showBrief, setShowBrief] = useState(false);
    const subject = team ? "HoBel 团队培训试点需求" : "AI 工程课程咨询";
    const content = team
        ? `${subject}\n方向：${track}\n想验证的任务：${goal.trim()}\n团队、环境及预计时间：${background.trim()}\n希望确认：试点材料、验收标准、负责人、周期、预算、辅导和课后复测安排。\n`
        : `课程咨询清单\n目标：${goal.trim()}\n已有经验：${background.trim()}\n希望确认：先修要求、实际班期、讲师、交付服务、价格、访问期与退款规则。\n`;
    const valid = Boolean(goal.trim());

    async function copy() {
        try {
            await navigator.clipboard.writeText(content);
            setStatus("已复制到剪贴板。");
        } catch {
            setShowBrief(true);
            setStatus("浏览器无法自动复制。请选中下方清单手动复制。");
        }
    }

    return (
        <div className="ac-project-brief hb-consultation">
            <h3>{team ? "整理团队试点需求" : "先整理你的学习需求"}</h3>
            <p>{team ? "建议填写场景和目标。请使用概述或脱敏信息，内容保留在当前页面。" : "填写后可复制清单，用于报名前确认。内容只在当前页面内处理。"}</p>
            {team && <label className="ac-note-label">试点方向
                <select value={track} onChange={(event) => setTrack(event.target.value)}>
                    <option>业务流程试点</option><option>AI 工程试点</option><option>需要先评估方向</option>
                </select>
            </label>}
            <label className="ac-note-label">{team ? "想验证的任务" : "想解决的具体问题"}
                <textarea value={goal} onChange={(event) => { setGoal(event.target.value); setStatus(""); }} placeholder={team ? "例如：把销售周报变成能复核、能交接的流程" : "例如：单卡推理并发不稳，想做压测与容量方案"} maxLength={team ? 500 : 2000} />
            </label>
            <label className="ac-note-label">{team ? "人数、技术环境与预计时间" : "已有经验与每周可投入时间"}
                <textarea value={background} onChange={(event) => { setBackground(event.target.value); setStatus(""); }} placeholder={team ? "例如：8 位运营同事，使用团队已有办公工具，希望下月试点" : "例如：两年后端经验，做过 Docker 部署，每周 6 小时"} maxLength={team ? 350 : 2000} />
            </label>
            <div className="ac-reading-tools">
                <button type="button" className="btn btn-primary" disabled={!valid} onClick={copy}>复制{team ? "试点需求" : "咨询清单"}</button>
                <Link href={team ? supportHref("team", undefined, "team") : supportHref("course")} className="btn btn-ghost">提交人工工单 →</Link>
                {email && valid && <a className="btn btn-ghost" href={`mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(content)}`}>用邮件客户端打开 ↗</a>}
            </div>
            {team && email && <p className="hb-muted">打开草稿后，请在邮件客户端确认并发送。</p>}
            {showBrief && <textarea aria-label="可手动复制的需求清单" className="hb-manual-brief" readOnly value={content} onFocus={(event) => event.target.select()} />}
            <p role="status" className="ac-reading-status">{status}</p>
        </div>
    );
}
