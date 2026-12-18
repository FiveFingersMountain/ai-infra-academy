"use client";

import { useSearchParams } from "next/navigation";
import { type FormEvent, useRef, useState } from "react";
import { browserApiUrl } from "@/lib/browser-api";
import { supportTopics, type SupportTopic } from "@/lib/support";

type Course = { slug: string; title: string };

export function RequestForm({ courses, email, wechat }: { courses: Course[]; email?: string; wechat?: string }) {
    const params = useSearchParams();
    const topic = params.get("topic") ?? "";
    const course = params.get("course") ?? "";
    const audience = params.get("audience") ?? "";

    return <Intake key={params.toString()} courses={courses} email={email} wechat={wechat}
        initialTopic={Object.hasOwn(supportTopics, topic) ? topic as SupportTopic : "other"}
        initialCourse={courses.some((item) => item.slug === course) ? course : ""}
        initialAudience={audience === "personal" || audience === "team" ? audience : topic === "team" ? "team" : ""} />;
}

function Intake({ courses, email, wechat, initialTopic, initialCourse, initialAudience }: {
    courses: Course[]; email?: string; wechat?: string; initialTopic: SupportTopic; initialCourse: string; initialAudience: string;
}) {
    const [topic, setTopic] = useState(initialTopic);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [ticket, setTicket] = useState("");
    const inFlight = useRef(false);
    const attempt = useRef<{ id: string; fields: string } | null>(null);

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (inFlight.current) return;
        const form = new FormData(event.currentTarget);
        const contact = String(form.get("contact") ?? "").trim();
        const message = String(form.get("message") ?? "").trim();
        if (!/^(1[3-9]\d{9}|[^@\s]+@[^@\s]+\.[^@\s]+)$/.test(contact) || message.length < 5) {
            setError("请填写有效的邮箱或中国大陆手机号，并具体说明你的问题。");
            return;
        }
        const payload = { topic, course: form.get("course"), audience: form.get("audience"), contact, message, consent: form.get("consent") === "on" };
        const fields = JSON.stringify(payload);
        inFlight.current = true;
        setBusy(true);
        setError("");
        try {
            if (attempt.current?.fields !== fields) {
                attempt.current = { fields, id: crypto.randomUUID() };
            }
            const id = attempt.current.id;
            const url = browserApiUrl("/support/requests");
            const response = await fetch(url, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ...payload, id }),
                signal: AbortSignal.timeout(12000),
            });
            if (response.status === 429) {
                setError("提交过于频繁，请稍后再试。");
                return;
            }
            if (!response.ok || (await response.json()).id !== id) {
                setError("暂未收到工单回执。内容仍在表单里，可以稍后重试。");
                return;
            }
            setTicket(id);
        } catch {
            setError("暂未收到工单回执。内容仍在表单里，请稍后重试或使用页面上的联系渠道。");
        } finally {
            setBusy(false);
            inFlight.current = false;
        }
    }

    const hint = topic === "team" ? "例如：10 位运营同事，希望练习销售周报，计划下月试点"
        : topic === "refund" || topic === "payment" ? "请填写订单号、课程和遇到的问题"
        : "请说明想学习的内容、希望参加的时间，或遇到的具体问题";

    return (
        <div className="ds-request">
            {ticket ? <div className="ds-ticket" role="status">
                <h3>工单已收到</h3><p>工单编号 <code>{ticket}</code></p>
                <p>运营可在工单队列查看，并通过你填写的邮箱或手机号回复。</p>
            </div> : <form className="ds-request-fields" onSubmit={submit} aria-busy={busy}>
                <label>咨询类型
                    <select value={topic} onChange={(event) => setTopic(event.target.value as SupportTopic)}>
                        {Object.entries(supportTopics).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                    </select>
                </label>
                <label>相关课程
                    <select name="course" defaultValue={initialCourse}>
                        <option value="">尚未选定</option>
                        {courses.map((course) => <option key={course.slug} value={course.slug}>{course.title}</option>)}
                    </select>
                </label>
                <label>咨询对象
                    <select name="audience" defaultValue={initialAudience}>
                        <option value="">请选择（选填）</option><option value="personal">个人</option><option value="team">团队</option>
                    </select>
                </label>
                <label>邮箱或中国大陆手机号
                    <input name="contact" required maxLength={160} />
                </label>
                <label>需要协助的事项
                    <textarea name="message" required minLength={5} maxLength={1200} placeholder={hint} />
                </label>
                <label className="ds-consent"><input name="consent" type="checkbox" required /> 同意学院运营处理以上信息并联系我。请勿填写验证码、付款密码或未脱敏的业务资料。</label>
                <div className="ds-action-row"><button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "正在提交…" : "提交人工工单"}</button></div>
                {error && <p className="ds-ticket" role="alert">{error}</p>}
            </form>}
            {(email || wechat) && <div className="ds-action-row">
                {email && <a className="hb-text-link" href={`mailto:${email}`}>发送邮件到 {email}</a>}
                {wechat && <span>客服微信 {wechat}</span>}
            </div>}
        </div>
    );
}
