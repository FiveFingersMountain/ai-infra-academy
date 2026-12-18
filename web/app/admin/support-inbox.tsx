"use client";

import { type FormEvent, useEffect, useState } from "react";
import { supportTopics, type SupportTopic } from "@/lib/support";
import { adminApi } from "./admin-api";
import { AuditHistory, ticketStates, type AuditEvent, type TicketState } from "./operations";

type Ticket = {
    id: string;
    topic: SupportTopic;
    course: string;
    audience: "" | "personal" | "team";
    contact: string;
    message: string;
    created_at: string;
    status: TicketState;
    revision: number;
};
type Inbox = { total: number; page_size: number; items: Ticket[] };
type Detail = Ticket & { history: AuditEvent[] };

const filters = [
    ["active", "全部待办"], ["pending", "待处理"], ["in_progress", "处理中"], ["handled", "已处理"],
] as const;

export function SupportInbox({ ticketId, enterprise, selectTicket }: {
    ticketId?: string; enterprise: boolean; selectTicket: (id?: string) => void;
}) {
    const [filter, setFilter] = useState<(typeof filters)[number][0]>("active");
    const [page, setPage] = useState(1);
    const [data, setData] = useState<Inbox | null>(null);
    const [refresh, setRefresh] = useState(0);
    const [error, setError] = useState("");

    useEffect(() => {
        if (ticketId) return;
        const controller = new AbortController();
        const params = new URLSearchParams({ page: String(page), enterprise: String(enterprise) });
        if (filter !== "active") params.set("state", filter);
        adminApi<Inbox>(`/admin/support/requests?${params}`, { signal: controller.signal })
            .then((result) => {
                if (controller.signal.aborted) return;
                if (result.items.length === 0 && page > 1) setPage(page - 1);
                else setData(result);
            })
            .catch((reason: Error) => {
                if (!controller.signal.aborted) setError(reason.message);
            });
        return () => controller.abort();
    }, [filter, page, refresh, enterprise, ticketId]);

    if (ticketId) return <TicketDetail key={ticketId} id={ticketId} close={() => { setData(null); selectTicket(); }} />;

    function changePage(next: number) {
        setData(null);
        setError("");
        setPage(next);
    }

    return (
        <section className="ops-stack">
            <div className="ops-section-head">
                <h1>{enterprise ? "企业咨询" : "客服工单"}</h1>
                <button type="button" className="btn btn-ghost" onClick={() => { setError(""); setRefresh((value) => value + 1); }}>刷新</button>
            </div>
            <div className="ops-actions" role="group" aria-label="按工单状态筛选">
                {filters.map(([value, label]) => <button key={value} type="button" className="btn btn-ghost" aria-pressed={filter === value} onClick={() => { if (filter !== value) { changePage(1); setFilter(value); } }}>{label}</button>)}
            </div>
            <p role="status">{error || (!data ? "正在加载工单…" : `共 ${data.total} 项`)}</p>
            {data?.items.map((ticket) => <article key={ticket.id} className="ops-card">
                <div className="ops-section-head"><h2>{supportTopics[ticket.topic]}</h2><span className="ops-state">{ticketStates[ticket.status]}</span></div>
                <p className="ops-subtle">{ticket.course || "未指定课程"} · {new Date(ticket.created_at).toLocaleString()}</p>
                <p className="ops-summary">{ticket.message}</p>
                <button type="button" className="btn btn-ghost" onClick={() => selectTicket(ticket.id)}>打开工单</button>
            </article>)}
            {data && data.total > data.page_size && <div className="ops-actions">
                <button type="button" className="btn btn-ghost" disabled={page === 1} onClick={() => changePage(page - 1)}>上一页</button>
                <span>第 {page} 页</span>
                <button type="button" className="btn btn-ghost" disabled={page * data.page_size >= data.total} onClick={() => changePage(page + 1)}>下一页</button>
            </div>}
        </section>
    );
}

function TicketDetail({ id, close }: { id: string; close: () => void }) {
    const [ticket, setTicket] = useState<Detail | null>(null);
    const [note, setNote] = useState("");
    const [state, setState] = useState<TicketState>("pending");
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [refresh, setRefresh] = useState(0);

    useEffect(() => {
        const controller = new AbortController();
        adminApi<Detail>(`/admin/support/requests/${encodeURIComponent(id)}`, { signal: controller.signal })
            .then((result) => {
                if (!controller.signal.aborted) {
                    setTicket(result);
                    setState(result.status);
                }
            })
            .catch((reason: Error) => { if (!controller.signal.aborted) setError(reason.message); });
        return () => controller.abort();
    }, [id, refresh]);

    async function save(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!ticket || sending || !note.trim()) return;
        setError("");
        setMessage("");
        setSending(true);
        try {
            await adminApi(`/admin/support/requests/${encodeURIComponent(id)}`, {
                method: "PATCH", body: JSON.stringify({ state, note, revision: ticket.revision }),
            });
            setNote("");
            setTicket(null);
            setRefresh((value) => value + 1);
            setMessage("工单处理记录已保存。");
        } catch (reason) {
            setError(reason instanceof Error ? reason.message : "工单保存失败");
        } finally {
            setSending(false);
        }
    }

    const contact = ticket?.contact ?? "";
    const phone = /^1[3-9]\d{9}$/.test(contact);
    const email = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact);
    return (
        <section className="ops-stack">
            <div className="ops-section-head"><h1>工单详情</h1><button className="btn btn-ghost" type="button" onClick={close}>返回列表</button></div>
            {message && <p role="status">{message}</p>}
            {error && <div className="ops-actions"><p className="form-error" role="alert">{error}</p><button className="btn btn-ghost" type="button" onClick={() => { setError(""); setRefresh((value) => value + 1); }}>刷新详情</button></div>}
            {!ticket && !error && <p role="status">正在读取工单…</p>}
            {ticket && <>
                <article className="ops-card">
                    <div className="ops-section-head"><h2>{supportTopics[ticket.topic]}</h2><span className="ops-state">{ticketStates[ticket.status]}</span></div>
                    <p className="ops-subtle">{ticket.course || "未指定课程"} · {new Date(ticket.created_at).toLocaleString()}</p>
                    <p className="ops-subtle">编号 {ticket.id}</p>
                    <p className="ops-note">{ticket.message}</p>
                    <div className="ops-actions">
                        <span>{contact}</span>
                        {phone && <a className="btn btn-primary" href={`tel:${contact}`}>拨号回访</a>}
                        {email && <a className="btn btn-primary" href={`mailto:${encodeURIComponent(contact).replace("%40", "@")}`}>邮件回访</a>}
                    </div>
                </article>
                <form className="ops-card ops-form" onSubmit={save}>
                    <h2>记录处理结果</h2>
                    <label>更新状态<select value={state} onChange={(event) => setState(event.target.value as TicketState)} disabled={sending}>
                        {Object.entries(ticketStates).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                    </select></label>
                    <label>处理意见<textarea value={note} onChange={(event) => setNote(event.target.value)} required maxLength={300} rows={3} placeholder="例如：已邮件回复班期，等待对方确认" disabled={sending} /></label>
                    <button type="submit" className="btn btn-primary" disabled={sending || !note.trim()}>{sending ? "保存中…" : "保存处理记录"}</button>
                </form>
                <section className="ops-card"><h2>处理历史</h2><AuditHistory items={ticket.history} /></section>
            </>}
        </section>
    );
}
