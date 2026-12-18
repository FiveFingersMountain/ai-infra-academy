"use client";

import { type FormEvent, useEffect, useState } from "react";
import { adminApi } from "./admin-api";
import { AuditHistory, type AuditEvent } from "./operations";

type CourseRow = {
    id: number; slug: string; title: string; price_cents: number; difficulty: string; published: boolean; status: string;
};
type CourseDetail = CourseRow & { description: string; lesson_count: number; history: AuditEvent[] };

function courseStatus(course: CourseRow) {
    if (course.published) return "已上架";
    if (course.status === "review_pending") return "待审核";
    if (course.status === "review_rejected") return "已退回";
    return "草稿";
}

export function CourseReview({ pendingOnly, canOperate, canDecide }: { pendingOnly: boolean; canOperate: boolean; canDecide: boolean }) {
    const [courses, setCourses] = useState<CourseRow[] | null>(null);
    const [selected, setSelected] = useState<number | null>(null);
    const [error, setError] = useState("");
    useEffect(() => {
        const controller = new AbortController();
        adminApi<CourseRow[]>("/admin/courses", { signal: controller.signal })
            .then(setCourses)
            .catch((reason: Error) => { if (!controller.signal.aborted) setError(reason.message); });
        return () => controller.abort();
    }, []);

    if (selected !== null) return <ReviewDetail key={selected} id={selected} canOperate={canOperate} canDecide={canDecide}
        close={() => setSelected(null)} update={(course) => setCourses((list) => list?.map((row) => row.id === course.id ? course : row) ?? null)} />;

    const visible = courses?.filter((course) => !pendingOnly || course.status === "review_pending");
    return (
        <section className="ops-stack">
            <h1>{pendingOnly ? "课程上架审核" : "课程管理"}</h1>
            {!visible && <p role="status">{error || "正在读取课程…"}</p>}
            {visible?.length === 0 && <p className="ops-subtle">{pendingOnly ? "暂无待审核课程。草稿可在「课程管理」提交审核。" : "暂无课程。"}</p>}
            {visible?.map((course) => <article className="ops-card" key={course.id}>
                <div className="ops-section-head"><h2>{course.title}</h2><span className="ops-state">{courseStatus(course)}</span></div>
                <p className="ops-subtle">{course.slug} · ¥{(course.price_cents / 100).toFixed(2)}</p>
                <button className="btn btn-ghost" type="button" onClick={() => setSelected(course.id)}>
                    {course.status === "review_pending" ? "查看审核资料" : "查看课程"}
                </button>
            </article>)}
        </section>
    );
}

function ReviewDetail({ id, canOperate, canDecide, close, update }: {
    id: number; canOperate: boolean; canDecide: boolean; close: () => void; update: (course: CourseRow) => void;
}) {
    const [course, setCourse] = useState<CourseDetail | null>(null);
    const [error, setError] = useState("");
    const [reply, setReply] = useState("");
    const [sending, setSending] = useState(false);
    const [revision, setRevision] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        adminApi<CourseDetail>(`/admin/courses/${id}/review`, { signal: controller.signal })
            .then(setCourse)
            .catch((reason: Error) => { if (!controller.signal.aborted) setError(reason.message); });
        return () => controller.abort();
    }, [id, revision]);

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!course || sending) return;
        const form = new FormData(event.currentTarget);
        const note = String(form.get("note") ?? "").trim();
        if (!note) { setError("请填写说明或审核意见。"); return; }
        const decision = form.get("decision");
        const endpoint = course.published ? "unpublish" : course.status === "review_pending" ? "review" : "submit-review";
        if (endpoint === "unpublish" && !window.confirm(`确定下架「${course.title}」？`)) return;
        if (decision === "approve" && !window.confirm(`确定批准并上架「${course.title}」？`)) return;
        setSending(true);
        setError("");
        setReply("");
        try {
            const result = await adminApi<CourseRow>(`/admin/courses/${id}/${endpoint}`, {
                method: "POST", body: JSON.stringify({ note, ...(decision ? { decision } : {}) }),
            });
            update(result);
            setCourse(null);
            setRevision((value) => value + 1);
            setReply("课程状态和审核意见已保存。");
        } catch (reason) {
            setError(reason instanceof Error ? reason.message : "更新课程状态失败");
        } finally {
            setSending(false);
        }
    }

    const reviewing = course?.status === "review_pending";
    return (
        <section className="ops-stack">
            <div className="ops-section-head"><h1>课程审核资料</h1><button type="button" className="btn btn-ghost" onClick={close}>返回列表</button></div>
            {error && <div className="ops-actions"><p className="form-error" role="alert">{error}</p><button type="button" className="btn btn-ghost" onClick={() => { setError(""); setRevision((value) => value + 1); }}>刷新详情</button></div>}
            {reply && <p role="status">{reply}</p>}
            {!course && !error && <p role="status">正在读取课程…</p>}
            {course && <>
                <article className="ops-card">
                    <div className="ops-section-head"><h2>{course.title}</h2><span className="ops-state">{courseStatus(course)}</span></div>
                    <p>{course.slug} · ¥{(course.price_cents / 100).toFixed(2)} · {course.lesson_count} 节</p>
                    {course.description && <p className="ops-note">{course.description}</p>}
                </article>
                {canOperate && (reviewing && !canDecide ? <p className="ops-subtle">已提交，等待负责人审核。</p> :
                    <form className="ops-card ops-form" onSubmit={submit}>
                        {reviewing && <label>审核决定<select name="decision" defaultValue="" required>
                            <option value="" disabled>请选择</option><option value="approve">批准并上架</option><option value="reject">退回修改</option>
                        </select></label>}
                        <label>{course.published ? "下架原因" : reviewing ? "审核意见" : "提交说明"}
                            <textarea name="note" rows={3} maxLength={300} required />
                        </label>
                        <button type="submit" className="btn btn-primary" disabled={sending}>
                            {sending ? "保存中…" : course.published ? "下架课程" : reviewing ? "保存审核决定" : "提交上架审核"}
                        </button>
                    </form>)}
                <section className="ops-card"><h2>审核历史</h2><AuditHistory items={course.history} /></section>
            </>}
        </section>
    );
}
