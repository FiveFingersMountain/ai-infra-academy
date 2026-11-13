"use client";

// Admin workspace console: cloud sandbox cost + quota + capacity control
// (NVIDIA + Ascend), designed for quick ops and fast recovery.

import { useCallback, useEffect, useState } from "react";
import "./workspace-panel.css";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

async function adminApi<T = unknown>(path: string, init?: RequestInit): Promise<T> {
  const token = typeof window !== "undefined" ? localStorage.getItem("admin_token") : null;
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (res.status === 401) {
    window.location.href = "/admin/login";
    throw new Error("unauthorized");
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(typeof body.detail === "string" ? body.detail : `请求失败 ${res.status}`);
  }
  return (await res.json()) as T;
}

const VENDOR_LABEL: Record<string, string> = { cpu: "CPU", nvidia: "NVIDIA", ascend: "昇腾" };
const STATUS_LABEL: Record<string, string> = {
  queued: "排队中", starting: "启动中", running: "运行中", paused: "已挂起",
  stopped: "已停止", error: "启动失败", recycled: "已回收",
};
const STATUS_BADGE: Record<string, string> = {
  queued: "wsb-warn", starting: "wsb-info", running: "wsb-ok", paused: "wsb-muted",
  stopped: "wsb-muted", error: "wsb-bad", recycled: "wsb-muted",
};
const fmtCost = (c: number) => `¥${(c / 100).toFixed(2)}`;
const fmtMin = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? m % 60 + "m" : ""}` : `${m}m`);

/** 客户端 CSV 导出（带 BOM，Excel 打开不乱码）。 */
function downloadCsv(filename: string, header: string[], rows: (string | number)[][]) {
  const esc = (v: string | number) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [header, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");
  const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

type Tab = "overview" | "batch" | "list" | "quotas" | "costs" | "alerts" | "pools" | "oplogs";

export function WorkspacePanel() {
  const [tab, setTab] = useState<Tab>("overview");
  const tabs: [Tab, string][] = [
    ["overview", "概览与资源"],
    ["batch", "开班管理"],
    ["list", "环境列表"],
    ["quotas", "额度管理"],
    ["costs", "成本看板"],
    ["alerts", "成本告警"],
    ["pools", "资源池 / 扩容"],
    ["oplogs", "操作审计"],
  ];
  return (
    <section>
      <h1 style={{ fontSize: 24, marginBottom: 6 }}>算力环境管控</h1>
      <p style={{ color: "var(--text-dim)", fontSize: 13.5, marginBottom: 16 }}>
        云上实战环境的可视化管控：启停 / 挂起 / 重置、额度与配额、按分钟计费、成本看板、闲置回收与扩容。
        支持 NVIDIA 与昇腾双厂商池，按量租用、无需自购服务器。
      </p>
      <div className="wsp-tabs">
        {tabs.map(([k, label]) => (
          <button key={k} className={`wsp-tab ${tab === k ? "active" : ""}`} onClick={() => setTab(k)}>
            {label}
          </button>
        ))}
      </div>
      {tab === "overview" && <Overview />}
      {tab === "batch" && <BatchTab />}
      {tab === "list" && <WorkspaceList />}
      {tab === "quotas" && <Quotas />}
      {tab === "costs" && <Costs />}
      {tab === "alerts" && <Alerts />}
      {tab === "pools" && <Pools />}
      {tab === "oplogs" && <OpLogs />}
    </section>
  );
}

/* ---------------- Overview ---------------- */

interface OverviewData {
  totals: {
    workspaces: number; running: number; paused: number; queued: number;
    error: number; recycled: number; success_rate: number;
    granted_minutes: number; used_minutes: number;
  };
  scheduler: {
    healthy: boolean; owner: string; lease_expires_at: string | null; tick_seconds: number;
  };
  costs: { today_cents: number; week_cents: number; month_cents: number; provider: string; idle_timeout_min: number; recycle_hour: number };
  vendors: { vendor: string; label: string; running: number; queued: number; limit: number; unlimited: boolean; price_per_min_cents: number }[];
}

function useOverview() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(() => {
    adminApi<OverviewData>("/admin/workspaces/overview").then(setData).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);
  return { data, error, reload: load };
}

function Overview() {
  const { data, error, reload } = useOverview();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  if (error) return <p className="form-error" role="alert">{error}</p>;
  if (!data) return <p className="empty-hint">加载中…</p>;
  const t = data.totals;
  const cards = [
    { label: "环境总数", value: t.workspaces, hint: "全部" },
    { label: "运行中", value: t.running, hint: "计费中" },
    { label: "排队中", value: t.queued, hint: "等待资源" },
    { label: "已挂起", value: t.paused, hint: "闲置回收" },
    { label: "启动失败", value: t.error, hint: "需处理" },
    { label: "启动成功率", value: `${(t.success_rate * 100).toFixed(1)}%`, hint: "累计" },
    { label: "今日花费", value: fmtCost(data.costs.today_cents), hint: "GPU" },
    { label: "近 7 天", value: fmtCost(data.costs.week_cents), hint: "GPU" },
    { label: "近 30 天", value: fmtCost(data.costs.month_cents), hint: "GPU" },
    { label: "额度使用", value: `${fmtMin(t.used_minutes)}`, hint: `共 ${fmtMin(t.granted_minutes)}` },
  ];

  async function recycleNow() {
    if (!window.confirm("确认一键回收？将挂起所有超过闲置时限的空闲环境，并为排队中的学员自动补位。")) return;
    setBusy(true); setMsg("");
    try {
      const r = await adminApi<{ idle_paused: number; promoted: number }>("/admin/workspaces/recycle-now", { method: "POST" });
      setMsg(`已挂起空闲环境 ${r.idle_paused} 个，补位启动 ${r.promoted} 个`);
      reload();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "操作失败");
    } finally { setBusy(false); }
  }

  return (
    <div>
      <div className="stat-grid">
        {cards.map((c) => (
          <div key={c.label} className="stat-card">
            <div className="stat-value">{c.value}</div>
            <div className="stat-label">{c.label} <span style={{ opacity: 0.6 }}>· {c.hint}</span></div>
          </div>
        ))}
      </div>

      <div className="panel" style={{ marginTop: 20 }}>
        <div className="wsp-panel-head">
          <div>
            <h3>资源池状态</h3>
            <p>空闲超过 {data.costs.idle_timeout_min} 分钟自动挂起；每日 {data.costs.recycle_hour}:00 强制回收；当前调度 {data.costs.provider}。
              {" "}调度器：<span className={data.scheduler?.healthy ? "wsb wsb-muted" : "wsb wsb-warn"} style={{ fontSize: 12 }}>
                {data.scheduler?.healthy ? "运行中" : "异常 / 未接管"}
              </span>
              {data.scheduler?.owner ? `（${data.scheduler.owner}，tick ${data.scheduler.tick_seconds}s）` : ""}
            </p>
          </div>
          <button className="btn btn-ghost" onClick={recycleNow} disabled={busy}>
            {busy ? "执行中…" : "一键空闲回收 + 队列补位"}
          </button>
        </div>
        {msg && <p className="wsp-msg">{msg}</p>}
        <table className="admin-table">
          <thead><tr><th>资源池</th><th>运行中</th><th>排队</th><th>容量上限</th><th>单价</th><th>建议</th></tr></thead>
          <tbody>
            {data.vendors.map((v) => (
              <tr key={v.vendor}>
                <td><span className={`ws-chip ws-chip-${v.vendor}`}>{v.label}</span></td>
                <td>{v.running}</td>
                <td>{v.queued}</td>
                <td>{v.unlimited ? "不限（免费）" : v.limit}</td>
                <td>{v.price_per_min_cents > 0 ? `${fmtCost(v.price_per_min_cents)}/分` : "免费"}</td>
                <td style={{ color: "var(--text-dim)", fontSize: 12.5 }}>
                  {v.unlimited ? "CPU 沙箱不占 GPU 成本" : v.queued > 0 ? "有排队，建议扩容" : v.running >= v.limit ? "已满，可扩容" : "充足"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------------- Workspace list ---------------- */

interface AdminWs {
  id: number; user_id: number; user_phone?: string; user_nickname?: string;
  course_slug: string; title: string;
  flavor: string; vendor: string; status: string; queue_position: number | null;
  used_minutes: number; granted_minutes: number; remaining_minutes: number;
  cost_cents: number; last_error: string; instance_id: string; provider: string;
}

function WorkspaceList() {
  const [status, setStatus] = useState("");
  const [vendor, setVendor] = useState("");
  const [course, setCourse] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ total: number; items: AdminWs[] } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<number | null>(null);

  const load = useCallback(() => {
    const qs = new URLSearchParams();
    if (status) qs.set("status", status);
    if (vendor) qs.set("vendor", vendor);
    if (course) qs.set("course_slug", course);
    if (q.trim()) qs.set("q", q.trim());
    qs.set("page", String(page));
    adminApi<{ total: number; items: AdminWs[] }>(`/admin/workspaces/list?${qs}`)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [status, vendor, course, q, page]);
  useEffect(load, [load]);

  async function act(id: number, method: string) {
    if (["stop", "reset"].includes(method)) {
      const label = method === "stop" ? "停止（保留数据，不再计费）" : "重置（销毁并重建环境）";
      if (!window.confirm(`确认对工作区 #${id} 执行「${label}」？`)) return;
    }
    setBusy(id); setError("");
    try { await adminApi(`/admin/workspaces/${id}/${method}`, { method: "POST" }); load(); }
    catch (e) { setError(e instanceof Error ? e.message : "操作失败"); }
    finally { setBusy(null); }
  }

  return (
    <div className="panel" style={{ marginTop: 16 }}>
      <div className="wsp-filters">
        <select value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }}>
          <option value="">全部状态</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select value={vendor} onChange={(e) => { setPage(1); setVendor(e.target.value); }}>
          <option value="">全部厂商</option>
          <option value="nvidia">NVIDIA</option>
          <option value="ascend">昇腾</option>
          <option value="cpu">CPU</option>
        </select>
        <input className="field-input" placeholder="课程 slug（如 p1-inference-specialty）" value={course} onChange={(e) => { setPage(1); setCourse(e.target.value); }} />
        <input className="field-input" placeholder="搜索学员：手机号 / 昵称 / 标题" value={q} onChange={(e) => { setPage(1); setQ(e.target.value); }} style={{ minWidth: 220 }} />
        <button className="btn btn-ghost" onClick={load}>刷新</button>
        <button
          className="btn btn-ghost"
          onClick={() => {
            const qs = new URLSearchParams();
            if (status) qs.set("status", status);
            if (vendor) qs.set("vendor", vendor);
            if (course) qs.set("course_slug", course);
            if (q.trim()) qs.set("q", q.trim());
            qs.set("page_size", "2000");
            adminApi<{ total: number; items: AdminWs[] }>(`/admin/workspaces/list?${qs}`)
              .then((d) =>
                downloadCsv(
                  `workspaces-${new Date().toISOString().slice(0, 10)}.csv`,
                  ["ID", "学员ID", "手机号", "昵称", "课程", "标题", "厂商", "状态", "已用分钟", "剩余分钟", "花费元", "实例ID"],
                  d.items.map((w) => [
                    w.id, w.user_id, w.user_phone ?? "", w.user_nickname ?? "",
                    w.course_slug, w.title, w.vendor, w.status,
                    w.used_minutes, w.remaining_minutes, (w.cost_cents / 100).toFixed(2), w.instance_id,
                  ])
                )
              )
              .catch((e) => setError(e.message));
          }}
        >
          导出 CSV
        </button>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      {!data ? <p className="empty-hint">加载中…</p> : (
        <>
          <table className="admin-table">
            <thead><tr><th>ID</th><th>学员</th><th>课程 / 档位</th><th>状态</th><th>用量</th><th>花费</th><th>实例</th><th>操作</th></tr></thead>
            <tbody>
              {data.items.map((w) => (
                <tr key={w.id}>
                  <td>{w.id}</td>
                  <td>
                    #{w.user_id}
                    {(w.user_phone || w.user_nickname) && (
                      <div style={{ color: "var(--text-dim)", fontSize: 12 }}>
                        {w.user_nickname || ""}{w.user_nickname && w.user_phone ? " · " : ""}{w.user_phone || ""}
                      </div>
                    )}
                  </td>
                  <td>
                    <div>{w.course_slug}</div>
                    <span className={`ws-chip ws-chip-${w.vendor}`}>{VENDOR_LABEL[w.vendor]}</span>{" "}
                    <small style={{ color: "var(--text-dim)" }}>{w.flavor}</small>
                  </td>
                  <td>
                    <span className={`wsb ${STATUS_BADGE[w.status] ?? "wsb-muted"}`}>
                      {STATUS_LABEL[w.status] ?? w.status}
                      {w.status === "queued" && w.queue_position ? ` #${w.queue_position}` : ""}
                    </span>
                    {w.status === "error" && <div className="wsp-err" title={w.last_error}>{w.last_error.slice(0, 40)}</div>}
                  </td>
                  <td>{fmtMin(w.used_minutes)} / {fmtMin(w.granted_minutes)}</td>
                  <td>{fmtCost(w.cost_cents)}</td>
                  <td style={{ color: "var(--text-dim)", fontSize: 12 }}>{w.instance_id || "—"}</td>
                  <td>
                    <div className="wsp-row-actions">
                      {["running", "starting"].includes(w.status) && <button className="btn btn-ghost" onClick={() => act(w.id, "suspend")} disabled={busy === w.id}>挂起</button>}
                      {w.status === "paused" && <button className="btn btn-primary" onClick={() => act(w.id, "resume")} disabled={busy === w.id}>恢复</button>}
                      {["running", "paused", "queued", "starting"].includes(w.status) && <button className="btn btn-ghost" onClick={() => act(w.id, "stop")} disabled={busy === w.id}>停止</button>}
                      {["running", "paused", "stopped", "error"].includes(w.status) && <button className="btn btn-ghost" onClick={() => act(w.id, "reset")} disabled={busy === w.id}>重置</button>}
                    </div>
                  </td>
                </tr>
              ))}
              {!data.items.length && <tr><td colSpan={8} className="empty-hint">暂无环境</td></tr>}
            </tbody>
          </table>
          <div className="wsp-pager">
            <button className="btn btn-ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>上一页</button>
            <span>第 {page} 页 · 共 {data.total} 个</span>
            <button className="btn btn-ghost" disabled={page * 20 >= data.total} onClick={() => setPage((p) => p + 1)}>下一页</button>
          </div>
        </>
      )}
    </div>
  );
}

/* ---------------- Quotas ---------------- */

interface QuotaData {
  courses: { course_slug: string; title: string; baseline_minutes: number; used_minutes: number; flavor: string }[];
  recent_grants: { id: number; user_id: number; course_slug: string; delta_minutes: number; reason: string; operator: string; created_at: string }[];
}

function Quotas() {
  const [data, setData] = useState<QuotaData | null>(null);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState({ user_id: "", course_slug: "p1-inference-specialty", delta_minutes: "60", reason: "" });

  const load = useCallback(() => {
    adminApi<QuotaData>("/admin/workspaces/quotas").then(setData).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  async function submit() {
    setMsg(""); setError("");
    try {
      const r = await adminApi<{ effective_quota_minutes: number; remaining_minutes: number }>("/admin/workspaces/quotas/adjust", {
        method: "POST",
        body: JSON.stringify({
          user_id: Number(form.user_id),
          course_slug: form.course_slug,
          delta_minutes: Number(form.delta_minutes),
          reason: form.reason,
        }),
      });
      setMsg(`已调整：学员 #${form.user_id} 的 ${form.course_slug} 有效额度 ${fmtMin(r.effective_quota_minutes)}，剩余 ${fmtMin(r.remaining_minutes)}`);
      load();
    } catch (e) { setError(e instanceof Error ? e.message : "调整失败"); }
  }

  return (
    <div style={{ marginTop: 16 }}>
      <div className="panel">
        <h3>课程赠送额度（基线）</h3>
        <p style={{ color: "var(--text-dim)", fontSize: 13 }}>每门课默认赠送的 GPU 分钟数；学员加购在下方追加，不影响其他学员。</p>
        {error && <p className="form-error" role="alert">{error}</p>}
        {!data ? <p className="empty-hint">加载中…</p> : (
          <table className="admin-table">
            <thead><tr><th>课程</th><th>档位</th><th>赠送额度</th><th>累计已用</th></tr></thead>
            <tbody>
              {data.courses.map((c) => (
                <tr key={c.course_slug}>
                  <td>{c.title}<div style={{ color: "var(--text-dim)", fontSize: 12 }}>{c.course_slug}</div></td>
                  <td>{c.flavor}</td>
                  <td>{c.baseline_minutes ? fmtMin(c.baseline_minutes) : "仅 CPU（免费）"}</td>
                  <td>{fmtMin(c.used_minutes)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="panel" style={{ marginTop: 20 }}>
        <h3>给学员加购 / 调整额度</h3>
        <div className="wsp-form">
          <input className="field-input" placeholder="学员 user_id" value={form.user_id} onChange={(e) => setForm({ ...form, user_id: e.target.value })} />
          <select value={form.course_slug} onChange={(e) => setForm({ ...form, course_slug: e.target.value })}>
            {data?.courses.map((c) => <option key={c.course_slug} value={c.course_slug}>{c.title}</option>)}
          </select>
          <input className="field-input" placeholder="增减分钟（可负）" value={form.delta_minutes} onChange={(e) => setForm({ ...form, delta_minutes: e.target.value })} />
          <input className="field-input" placeholder="原因（记账用）" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
          <button className="btn btn-primary" onClick={submit}>提交调整</button>
        </div>
        {msg && <p className="wsp-msg">{msg}</p>}
        {data && (
          <table className="admin-table" style={{ marginTop: 16 }}>
            <thead><tr><th>时间</th><th>学员</th><th>课程</th><th>增减</th><th>原因</th><th>操作人</th></tr></thead>
            <tbody>
              {data.recent_grants.map((g) => (
                <tr key={g.id}>
                  <td style={{ color: "var(--text-dim)", fontSize: 12 }}>{g.created_at.slice(0, 16).replace("T", " ")}</td>
                  <td>#{g.user_id}</td>
                  <td>{g.course_slug}</td>
                  <td style={{ color: g.delta_minutes >= 0 ? "#4ade80" : "#ff8a8a" }}>{g.delta_minutes > 0 ? "+" : ""}{g.delta_minutes}m</td>
                  <td>{g.reason || "—"}</td>
                  <td>{g.operator}</td>
                </tr>
              ))}
              {!data.recent_grants.length && <tr><td colSpan={6} className="empty-hint">暂无调整记录</td></tr>}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

/* ---------------- Costs ---------------- */

interface CostData {
  range_days: number;
  series: {
    daily: [string, number][];
    by_course: [string, number][];
    by_vendor: [string, number][];
    top_users: [string, number][];
  };
}

function Costs() {
  const [data, setData] = useState<CostData | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    adminApi<CostData>("/admin/workspaces/costs?days=30").then(setData).catch((e) => setError(e.message));
  }, []);
  if (error) return <p className="form-error" role="alert">{error}</p>;
  if (!data) return <p className="empty-hint">加载中…</p>;
  return (
    <div style={{ marginTop: 16 }}>
      <div className="panel">
        <h3>每日 GPU 花费（近 {data.range_days} 天，元）</h3>
        <button
          className="btn btn-ghost"
          style={{ marginBottom: 12 }}
          onClick={() =>
            downloadCsv(
              `workspace-costs-${new Date().toISOString().slice(0, 10)}.csv`,
              ["日期", "花费元"],
              data.series.daily.map(([d, c]) => [d, (c / 100).toFixed(2)])
            )
          }
        >
          导出每日花费 CSV
        </button>
        <Bars data={data.series.daily.map(([d, c]) => [d, Math.round(c / 100)])} />
      </div>
      <div className="wsp-two-col">
        <div className="panel">
          <h3>按课程</h3>
          <Bars data={data.series.by_course.map(([c, v]) => [c, Math.round(v / 100)])} horizontal />
        </div>
        <div className="panel">
          <h3>按厂商</h3>
          <Bars data={data.series.by_vendor.map(([v, c]) => [VENDOR_LABEL[v] ?? v, Math.round(c / 100)])} horizontal />
        </div>
      </div>
      <div className="panel" style={{ marginTop: 20 }}>
        <h3>花费 Top 学员（元）</h3>
        {data.series.top_users.length ? (
          <table className="admin-table">
            <thead><tr><th>学员</th><th>花费</th></tr></thead>
            <tbody>
              {data.series.top_users.map(([uid, c]) => (
                <tr key={uid}><td>#{uid}</td><td>{fmtCost(c)}</td></tr>
              ))}
            </tbody>
          </table>
        ) : <p className="empty-hint">暂无 GPU 花费</p>}
      </div>
    </div>
  );
}

function Bars({ data, horizontal }: { data: [string, number][]; horizontal?: boolean }) {
  if (!data.length) return <p className="empty-hint">暂无数据</p>;
  const max = Math.max(...data.map(([, v]) => v)) || 1;
  if (horizontal) {
    return (
      <div className="wsp-hbars">
        {data.map(([label, v]) => (
          <div key={label} className="wsp-hbar">
            <span className="wsp-hbar-label">{label}</span>
            <div className="wsp-hbar-track"><div style={{ width: `${(v / max) * 100}%` }} /></div>
            <span className="wsp-hbar-val">¥{v}</span>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="bar-row">
      {data.map(([date, value]) => (
        <div key={date} className="bar-item" title={`${date}: ¥${value}`}>
          <div className="bar" style={{ height: `${(value / max) * 100}%` }} />
          <span className="bar-label">{date.slice(5)}</span>
        </div>
      ))}
    </div>
  );
}

/* ---------------- Alerts ---------------- */

interface AlertData {
  rules: { id: number; name: string; scope: string; threshold_cents: number; enabled: boolean; notify_channel: string }[];
  events: { id: number; rule_id: number; user_id: number | null; workspace_id: number | null; amount_cents: number; message: string; acknowledged: boolean; triggered_at: string }[];
}

const SCOPE_LABEL: Record<string, string> = { user_day: "学员单日", workspace: "单个工作区", total_day: "平台单日" };

function Alerts() {
  const [data, setData] = useState<AlertData | null>(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", scope: "user_day", threshold_yuan: "20" });
  const [msg, setMsg] = useState("");

  const load = useCallback(() => {
    adminApi<AlertData>("/admin/workspaces/alerts").then(setData).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  async function toggle(id: number) {
    setError("");
    try { await adminApi(`/admin/workspaces/alerts/${id}/toggle`, { method: "POST" }); load(); }
    catch (e) { setError(e instanceof Error ? e.message : "操作失败"); }
  }
  async function ack(id: number) {
    setError("");
    try { await adminApi(`/admin/workspaces/alerts/events/${id}/ack`, { method: "POST" }); load(); }
    catch (e) { setError(e instanceof Error ? e.message : "操作失败"); }
  }
  async function create() {
    setError(""); setMsg("");
    try {
      await adminApi("/admin/workspaces/alerts", {
        method: "POST",
        body: JSON.stringify({
          name: form.name || `${SCOPE_LABEL[form.scope]}告警`,
          scope: form.scope,
          threshold_cents: Math.round(Number(form.threshold_yuan) * 100),
          enabled: true,
          notify_channel: "console",
        }),
      });
      setMsg("告警规则已创建");
      load();
    } catch (e) { setError(e instanceof Error ? e.message : "创建失败"); }
  }

  return (
    <div style={{ marginTop: 16 }}>
      <div className="panel">
        <h3>阈值告警</h3>
        <p style={{ color: "var(--text-dim)", fontSize: 13 }}>达到阈值自动记录告警（后台可见，可对接 webhook）；对应用户/工作区在事件中可定位。</p>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="wsp-form">
          <input className="field-input" placeholder="规则名（可空）" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <select value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value })}>
            {Object.entries(SCOPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <input className="field-input" placeholder="阈值（元）" value={form.threshold_yuan} onChange={(e) => setForm({ ...form, threshold_yuan: e.target.value })} />
          <button className="btn btn-primary" onClick={create}>新增规则</button>
        </div>
        {msg && <p className="wsp-msg">{msg}</p>}
        {data && (
          <table className="admin-table">
            <thead><tr><th>规则</th><th>范围</th><th>阈值</th><th>状态</th><th>操作</th></tr></thead>
            <tbody>
              {data.rules.map((r) => (
                <tr key={r.id}>
                  <td>{r.name}</td>
                  <td>{SCOPE_LABEL[r.scope] ?? r.scope}</td>
                  <td>{fmtCost(r.threshold_cents)}</td>
                  <td><span className={`wsb ${r.enabled ? "wsb-ok" : "wsb-muted"}`}>{r.enabled ? "启用" : "停用"}</span></td>
                  <td><button className="btn btn-ghost" onClick={() => toggle(r.id)}>{r.enabled ? "停用" : "启用"}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="panel" style={{ marginTop: 20 }}>
        <h3>告警事件</h3>
        {data && (
          <table className="admin-table">
            <thead><tr><th>时间</th><th>内容</th><th>金额</th><th>状态</th><th>操作</th></tr></thead>
            <tbody>
              {data.events.map((e) => (
                <tr key={e.id}>
                  <td style={{ color: "var(--text-dim)", fontSize: 12 }}>{e.triggered_at.slice(0, 16).replace("T", " ")}</td>
                  <td style={{ maxWidth: 380 }}>{e.message}</td>
                  <td>{fmtCost(e.amount_cents)}</td>
                  <td><span className={`wsb ${e.acknowledged ? "wsb-muted" : "wsb-warn"}`}>{e.acknowledged ? "已处理" : "待处理"}</span></td>
                  <td>{!e.acknowledged && <button className="btn btn-ghost" onClick={() => ack(e.id)}>标记已处理</button>}</td>
                </tr>
              ))}
              {!data.events.length && <tr><td colSpan={5} className="empty-hint">暂无告警</td></tr>}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

/* ---------------- Operation audit (操作审计) ---------------- */

interface OpLog {
  id: number; admin_name: string; action: string;
  target_type: string; target_id: string; detail: string; created_at: string;
}

const OP_LABEL: Record<string, string> = {
  "pool.scale": "资源池扩容/缩容",
  "workspace.suspend": "强制挂起",
  "workspace.resume": "强制恢复",
  "workspace.stop": "强制停止",
  "workspace.reset": "强制重置",
  "recycle.pause": "一键回收（挂起）",
  "recycle.stop": "下课回收（停止）",
  "class.batch-start": "一键开班",
  "quota.adjust": "额度加购",
  "alert.create": "新建告警规则",
  "alert.toggle": "启停告警规则",
};

function OpLogs() {
  const [logs, setLogs] = useState<OpLog[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setBusy(true);
    adminApi<{ total: number; items: OpLog[] }>("/admin/workspaces/op-logs?page_size=100")
      .then((d) => { setLogs(d.items); setTotal(d.total); })
      .catch((e) => setError(e.message))
      .finally(() => setBusy(false));
  }, []);
  useEffect(load, [load]);

  return (
    <div style={{ marginTop: 16 }}>
      <div className="panel">
        <h3>操作审计</h3>
        <p style={{ color: "var(--text-dim)", fontSize: 13, lineHeight: 1.7 }}>
          后台破坏性 / 涉钱操作的留痕：谁在何时对哪个对象做了什么。开班、扩容、一键回收、强制停止/重置、额度加购、告警变更等均记录，OWNER / OPS 可查。
        </p>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <button className="btn btn-ghost" onClick={load} disabled={busy}>刷新</button>
          <span style={{ color: "var(--text-dim)", fontSize: 12 }}>共 {total} 条</span>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        {logs && (
          <table className="admin-table" style={{ marginTop: 16 }}>
            <thead><tr><th>时间</th><th>操作人</th><th>操作</th><th>对象</th><th>详情</th></tr></thead>
            <tbody>
              {!logs.length && <tr><td colSpan={5} className="empty-hint">暂无操作记录</td></tr>}
              {logs.map((l) => (
                <tr key={l.id}>
                  <td style={{ color: "var(--text-dim)", fontSize: 12, whiteSpace: "nowrap" }}>
                    {new Date(l.created_at).toLocaleString()}
                  </td>
                  <td>{l.admin_name}</td>
                  <td>{OP_LABEL[l.action] ?? l.action}</td>
                  <td style={{ fontSize: 12 }}>
                    {l.target_type}{l.target_id ? ` · ${l.target_id}` : ""}
                  </td>
                  <td style={{ fontSize: 12, maxWidth: 420, wordBreak: "break-all" }}>{l.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

/* ---------------- Pools / scaling ---------------- */

function Pools() {
  const { data, error, reload } = useOverview();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState("");

  async function scale(vendor: string, delta: number) {
    if (delta < 0 && !window.confirm(`确认将 ${VENDOR_LABEL[vendor]} 容量缩减 ${-delta} 个？缩容不会中断运行中实例，只停止新调度。`)) return;
    setBusy(vendor); setMsg("");
    try {
      const r = await adminApi<{ running_limit: number; promoted: number }>("/admin/workspaces/scale", {
        method: "POST",
        body: JSON.stringify({ vendor, delta }),
      });
      setMsg(`${VENDOR_LABEL[vendor]} 容量已调整为 ${r.running_limit}${r.promoted ? `，自动补位启动 ${r.promoted} 个` : ""}`);
      reload();
    } catch (e) { setMsg(e instanceof Error ? e.message : "扩容失败"); }
    finally { setBusy(null); }
  }

  if (error) return <p className="form-error" role="alert">{error}</p>;
  if (!data) return <p className="empty-hint">加载中…</p>;
  return (
    <div style={{ marginTop: 16 }}>
      <div className="panel">
        <h3>资源池与扩容</h3>
        <p style={{ color: "var(--text-dim)", fontSize: 13 }}>
          按量租用云 GPU，无需自购服务器。扩容立即生效：排队中的学员会自动补位，无需重新点击。
          CPU 沙箱免费、不占 GPU 容量。
        </p>
        {msg && <p className="wsp-msg">{msg}</p>}
        <div className="wsp-pool-grid">
          {data.vendors.map((v) => (
            <div className="wsp-pool-card" key={v.vendor}>
              <div className="wsp-pool-head">
                <span className={`ws-chip ws-chip-${v.vendor}`}>{v.label}</span>
                <span className="wsp-pool-price">{v.price_per_min_cents > 0 ? `${fmtCost(v.price_per_min_cents)}/分` : "免费"}</span>
              </div>
              <div className="wsp-pool-nums">
                <div><b>{v.running}</b><span>运行中</span></div>
                <div><b>{v.queued}</b><span>排队</span></div>
                <div><b>{v.unlimited ? "∞" : v.limit}</b><span>容量</span></div>
              </div>
              {!v.unlimited && (
                <div className="wsp-pool-actions">
                  <button className="btn btn-ghost" disabled={busy === v.vendor || v.limit <= 0} onClick={() => scale(v.vendor, -1)}>−1</button>
                  <button className="btn btn-primary" disabled={busy === v.vendor} onClick={() => scale(v.vendor, 1)}>+1 扩容</button>
                  <button className="btn btn-ghost" disabled={busy === v.vendor} onClick={() => scale(v.vendor, 5)}>+5</button>
                </div>
              )}
              {v.unlimited && <p className="wsp-pool-note">免费沙箱，无需扩容</p>}
              {!v.unlimited && v.queued > 0 && <p className="wsp-pool-warn">有 {v.queued} 人排队，建议扩容</p>}
            </div>
          ))}
        </div>
      </div>
      <div className="panel" style={{ marginTop: 20 }}>
        <h3>接入生产云（切换方式）</h3>
        <p style={{ color: "var(--text-dim)", fontSize: 13, lineHeight: 1.8 }}>
          当前调度器：<b>{data.costs.provider}</b>。生产默认华为云昇腾：设置 <code>WS_PROVIDER=huawei</code> + AK/SK/项目/网络变量，
          按量租用 ECS GPU/NPU（昇腾选 <code>b1.ascend-16g / c1.ascend-64g</code>，NVIDIA 走 <code>huawei</code> GPU 规格）。
          建实例是异步的：学员看到「启动中」= 云上创建中，调度器轮询到就绪才回写访问地址并开始计费；
          云 API 失败会自动计入启动失败率并标记 ERROR，可在环境列表一键重置恢复。首次联调先跑
          <code>deploy/workspace/huawei_smoke.py</code> 验证签名。
        </p>
      </div>
    </div>
  );
}

/* ---------------- Class batch management (导师开班) ---------------- */

interface BatchResult {
  course_slug: string;
  plan_title: string;
  flavor: string;
  stats: { eligible: number; started: number; queued: number; reused: number; skipped: number; promoted: number };
  results: { user_id: number; workspace_id: number; status: string; error: string }[];
}

function BatchTab() {
  const [courses, setCourses] = useState<QuotaData["courses"] | null>(null);
  const [courseSlug, setCourseSlug] = useState("");
  const [idsInput, setIdsInput] = useState("");
  const [result, setResult] = useState<BatchResult | null>(null);
  const [check, setCheck] = useState<AdminWs[] | null>(null);
  const [busy, setBusy] = useState<"" | "open" | "check" | "end">("");
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");

  const loadCourses = useCallback(() => {
    adminApi<QuotaData>("/admin/workspaces/quotas")
      .then((d) => {
        setCourses(d.courses);
        setCourseSlug((prev) => prev || (d.courses[0]?.course_slug ?? ""));
      })
      .catch((e) => setError(e.message));
  }, []);
  useEffect(loadCourses, [loadCourses]);

  async function openClass() {
    if (!courseSlug) return;
    setBusy("open"); setError(""); setMsg(""); setResult(null); setCheck(null);
    const ids = idsInput.split(",").map((s) => s.trim()).filter(Boolean).map(Number).filter((n) => !Number.isNaN(n));
    try {
      const r = await adminApi<BatchResult>("/admin/workspaces/batch-start", {
        method: "POST",
        body: JSON.stringify({ course_slug: courseSlug, user_ids: ids.length ? ids : null }),
      });
      setResult(r);
      setMsg(`开班完成：${r.stats.started} 就绪 / ${r.stats.queued} 排队 / ${r.stats.reused} 复用 / ${r.stats.skipped} 跳过`);
    } catch (e) { setError(e instanceof Error ? e.message : "开班失败"); }
    finally { setBusy(""); }
  }

  async function readiness() {
    if (!courseSlug) return;
    setBusy("check"); setError(""); setMsg("");
    try {
      const r = await adminApi<{ total: number; items: AdminWs[] }>(
        `/admin/workspaces/list?course_slug=${encodeURIComponent(courseSlug)}&page_size=200`
      );
      setCheck(r.items);
    } catch (e) { setError(e instanceof Error ? e.message : "就绪检查失败"); }
    finally { setBusy(""); }
  }

  async function endClass() {
    if (!courseSlug) return;
    if (!window.confirm("确认下课回收？将停止该课程全部运行中环境（数据保留、停止计费），并为等待补位的学员重新排队。")) return;
    setBusy("end"); setError(""); setMsg("");
    try {
      const r = await adminApi<{ stopped: number; idle_paused: number; promoted: number }>(
        `/admin/workspaces/recycle-now?course_slug=${encodeURIComponent(courseSlug)}&mode=stop`,
        { method: "POST" }
      );
      setMsg(`下课回收完成：停止 ${r.stopped} 个（数据保留、停止计费），补位 ${r.promoted} 个`);
      setCheck(null); setResult(null);
    } catch (e) { setError(e instanceof Error ? e.message : "下课回收失败"); }
    finally { setBusy(""); }
  }

  const runningCount = (s: string) => (check ?? []).filter((w) => w.status === s).length;

  return (
    <div style={{ marginTop: 16 }}>
      <div className="panel">
        <h3>导师一键开班</h3>
        <p style={{ color: "var(--text-dim)", fontSize: 13, lineHeight: 1.7 }}>
          选一门课，一键给全班建好实战环境：已购学员自动开通，容量不足自动排队（扩容即补位），已存在环境的学员直接复用。
          开课前 5 分钟点「就绪检查」，确认没人掉队再上课。
        </p>
        <div className="wsp-form">
          <select
            value={courseSlug}
            onChange={(e) => { setCourseSlug(e.target.value); setResult(null); setCheck(null); }}
            style={{ minWidth: 240 }}
          >
            {courses?.map((c) => (
              <option key={c.course_slug} value={c.course_slug}>
                {c.title}（{c.baseline_minutes ? fmtMin(c.baseline_minutes) + " 额度" : "仅 CPU"}）
              </option>
            ))}
          </select>
          <input
            className="field-input"
            style={{ width: 260 }}
            placeholder="可选：学员 user_id，逗号分隔；留空=全部已购学员"
            value={idsInput}
            onChange={(e) => setIdsInput(e.target.value)}
          />
          <button className="btn btn-primary" onClick={openClass} disabled={busy !== "" || !courseSlug}>
            {busy === "open" ? "开班中…" : "一键开班"}
          </button>
          <button className="btn btn-ghost" onClick={readiness} disabled={busy !== "" || !courseSlug}>
            {busy === "check" ? "检查中…" : "就绪检查"}
          </button>
          <button className="btn btn-ghost" onClick={endClass} disabled={busy !== "" || !courseSlug}>
            {busy === "end" ? "回收中…" : "下课回收"}
          </button>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        {msg && <p className="wsp-msg">{msg}</p>}

        {result && (
          <div className="wsp-pool-grid" style={{ marginTop: 16 }}>
            <div className="wsp-pool-card">
              <div className="wsp-pool-head">
                <span className="ws-chip ws-chip-nvidia">{result.plan_title}</span>
                <span className="wsp-pool-price">{result.flavor}</span>
              </div>
              <div className="wsp-pool-nums">
                <div><b>{result.stats.started}</b><span>就绪</span></div>
                <div><b>{result.stats.queued}</b><span>排队</span></div>
                <div><b>{result.stats.reused}</b><span>复用</span></div>
                <div><b>{result.stats.skipped}</b><span>跳过</span></div>
              </div>
              {result.stats.queued > 0 && <p className="wsp-pool-warn">有 {result.stats.queued} 人排队：去「资源池」扩容后自动补位</p>}
              {result.stats.skipped > 0 && <p className="wsp-err">有 {result.stats.skipped} 人未开通（未购/额度用尽），见下方明细</p>}
            </div>
          </div>
        )}

        {result && (
          <table className="admin-table" style={{ marginTop: 16 }}>
            <thead>
              <tr><th>学员</th><th>环境</th><th>状态</th><th>说明</th></tr>
            </thead>
            <tbody>
              {result.results.map((r) => (
                <tr key={r.user_id}>
                  <td>#{r.user_id}</td>
                  <td>#{r.workspace_id}</td>
                  <td><span className={`wsb ${r.status === "running" ? "wsb-ok" : r.status === "queued" ? "wsb-warn" : r.status === "skipped" ? "wsb-bad" : "wsb-muted"}`}>{r.status}</span></td>
                  <td style={{ color: "var(--text-dim)", fontSize: 12 }}>{r.error || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {check && (
          <div style={{ marginTop: 20 }}>
            <h4 style={{ margin: "0 0 8px" }}>该课当前状态</h4>
            <div className="wsp-pool-nums">
              <div><b>{runningCount("running")}</b><span>运行中</span></div>
              <div><b>{runningCount("queued")}</b><span>排队</span></div>
              <div><b>{runningCount("error")}</b><span>失败</span></div>
              <div><b>{runningCount("paused")}</b><span>挂起</span></div>
              <div><b>{runningCount("stopped")}</b><span>已停止</span></div>
            </div>
            {runningCount("error") > 0 && (
              <p className="wsp-err" role="alert">有失败环境：在「环境列表」按课程过滤后一键重置，再点「就绪检查」确认。</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
