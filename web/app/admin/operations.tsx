"use client";

import { useEffect, useState } from "react";
import { supportTopics, type SupportTopic } from "@/lib/support";
import { adminApi } from "./admin-api";

export type TicketState = "pending" | "in_progress" | "handled";
export const ticketStates: Record<TicketState, string> = {
    pending: "待处理", in_progress: "处理中", handled: "已处理",
};

export type AuditEvent = {
    id: number; actor: string; action: string; target_type: string; target_id: string; created_at: string; note?: string;
};

const operationsLabels: Record<string, string> = {
    "support.pending": "工单退回待处理", "support.in_progress": "记录工单跟进", "support.handled": "完成工单",
    "course.submit": "提交课程审核", "course.approve": "批准并上架", "course.reject": "退回课程",
    "course.publish": "上架课程", "course.unpublish": "下架课程", "order.refund": "登记退款",
    "recycle.pause": "挂起闲置工作区", "recycle.stop": "回收课程工作区",
    "workspace.stop": "停止工作区", "workspace.reset": "重置工作区",
    "workspace.suspend": "挂起工作区", "workspace.resume": "恢复工作区",
    "class.batch-start": "开班", "pool.scale": "调整算力容量", "quota.adjust": "调整算力额度",
    "alert.create": "添加告警规则", "alert.delete": "删除告警规则",
};

type Todo = { id: string; topic: SupportTopic; course: string; status: TicketState; created_at: string };
type WorkbenchData = {
    tickets: number; enterprise: number; reviews: number; recent: Todo[]; audit: AuditEvent[];
    notification_enabled: boolean; notification_failures: number;
};

export function AuditHistory({ items }: { items: AuditEvent[] }) {
    if (items.length === 0) return <p className="ops-subtle">暂无操作记录。</p>;
    return <ol className="ops-history">
        {items.map((entry) => (
            <li key={entry.id}>
                <strong>{operationsLabels[entry.action] ?? entry.action}</strong>
                <span>{entry.actor} · <time dateTime={entry.created_at}>{new Date(entry.created_at).toLocaleString()}</time></span>
                {entry.note && <p>{entry.note}</p>}
            </li>
        ))}
    </ol>;
}

export function Operations({ onOpen }: {
    onOpen: (target: "support" | "enterprise" | "review", ticketId?: string) => void;
}) {
    const [data, setData] = useState<WorkbenchData | null>(null);
    const [error, setError] = useState("");
    const [refresh, setRefresh] = useState(0);
    useEffect(() => {
        const controller = new AbortController();
        adminApi<WorkbenchData>("/admin/operations", { signal: controller.signal })
            .then(setData)
            .catch((reason: Error) => { if (!controller.signal.aborted) setError(reason.message); });
        return () => controller.abort();
    }, [refresh]);

    const groups = [
        { label: "客服待办", count: data?.tickets, target: "support" },
        { label: "企业咨询", count: data?.enterprise, target: "enterprise" },
        { label: "课程待审核", count: data?.reviews, target: "review" },
    ] as const;
    return (
        <section className="ops-stack">
            <div className="ops-section-head"><h1>运营工作台</h1><button className="btn btn-ghost" type="button" onClick={() => { setError(""); setRefresh((value) => value + 1); }}>刷新待办</button></div>
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="ops-todo-grid">
                {groups.map(({ label, count, target }) => (
                    <button type="button" className="ops-todo" key={target} onClick={() => onOpen(target)}>
                        <span>{label}</span><strong>{count ?? "—"}</strong>
                    </button>
                ))}
            </div>
            {data && <>
                <section className="ops-card">
                    <h2>最近待处理的咨询</h2>
                    {data.recent.length === 0 ? <p className="ops-subtle">目前没有待处理的咨询。</p> : <ul className="ops-link-list">
                        {data.recent.map((ticket) => <li key={ticket.id}>
                            <button type="button" onClick={() => onOpen("support", ticket.id)}>
                                <span>{supportTopics[ticket.topic]}{ticket.course ? ` · ${ticket.course}` : ""}</span>
                                <span className="ops-state">{ticketStates[ticket.status]} →</span>
                            </button>
                        </li>)}
                    </ul>}
                </section>
                <section className="ops-card">
                    <h2>企业微信提醒</h2>
                    <p>{data.notification_enabled ? "已配置发送渠道" : "等待配置企业微信群机器人"}</p>
                    {data.notification_failures > 0 && <p role="status">有 {data.notification_failures} 条工单提醒达到重试上限，请核对机器人配置和服务器日志。</p>}
                </section>
                <section className="ops-card"><h2>最近操作</h2><AuditHistory items={data.audit} /></section>
            </>}
        </section>
    );
}
