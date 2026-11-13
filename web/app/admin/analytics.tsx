"use client";

/* 运营数据分析：学员信息统计 / 学习情况 / 云环境（算力）数据运营与管理。 */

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
  if (!res.ok) throw new Error(`request failed: ${res.status}`);
  return (await res.json()) as T;
}

/** 客户端 CSV 导出（带 BOM，Excel 打开不乱码）。 */
function downloadCsv(filename: string, header: string[], rows: (string | number | null)[][]) {
  const esc = (v: string | number | null) => {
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

const fmtCost = (c: number) => `¥${(c / 100).toFixed(2)}`;
const fmtMin = (m: number) =>
  m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? m % 60 + "m" : ""}` : `${m}m`;
const fmtPct = (p: number) => `${(p * 100).toFixed(1)}%`;
const fmtDate = (s: string | null) => (s ? s.slice(0, 16).replace("T", " ") : "—");

const STATUS_LABEL: Record<string, string> = {
  queued: "排队中", starting: "启动中", running: "运行中", paused: "已挂起",
  stopped: "已停止", error: "异常", recycled: "已回收",
};

function Bars({ data }: { data: [string, number][] }) {
  if (!data.length) return <p className="empty-hint">暂无数据</p>;
  const max = Math.max(...data.map(([, v]) => v)) || 1;
  return (
    <div className="bar-row">
      {data.map(([date, value]) => (
        <div key={date} className="bar-item" title={`${date}: ${value}`}>
          <div className="bar" style={{ height: `${(value / max) * 100}%` }} />
          <span className="bar-label">{date.slice(5)}</span>
        </div>
      ))}
    </div>
  );
}

type SubTab = "learning" | "workspaces" | "learners";

export function AnalyticsPanel() {
  const [tab, setTab] = useState<SubTab>("learning");
  const tabs: [SubTab, string][] = [
    ["learning", "学习情况"],
    ["workspaces", "环境运营"],
    ["learners", "学员分析"],
  ];
  return (
    <section>
      <h1 style={{ fontSize: 24, marginBottom: 6 }}>运营数据</h1>
      <p style={{ color: "var(--text-dim)", fontSize: 13.5, marginBottom: 16 }}>
        学员信息统计与学习情况分析（活跃 / 停滞 / 课程进度），以及后台购买的云环境
        （GPU/算力）用量与成本数据运营。
      </p>
      <div className="wsp-tabs">
        {tabs.map(([k, label]) => (
          <button key={k} className={`wsp-tab ${tab === k ? "active" : ""}`} onClick={() => setTab(k)}>
            {label}
          </button>
        ))}
      </div>
      {tab === "learning" && <LearningTab />}
      {tab === "workspaces" && <WorkspacesTab />}
      {tab === "learners" && <LearnersTab />}
    </section>
  );
}

/* ================= 学习情况 ================= */

interface LearningData {
  range_days: number;
  active_days: number;
  stale_days: number;
  summary: {
    learners_owned: number; learners_started: number; learners_active: number;
    lessons_completed: number; courses_with_progress: number;
    avg_completion_rate: number; stale_count: number;
  };
  courses: {
    course_slug: string; title: string; lessons: number; owned: number; started: number;
    completed: number; completion_rate: number; avg_progress: number; recent_active: number;
  }[];
  progress_buckets: { bucket: string; count: number }[];
  daily_active: [string, number][];
  stale_learners: { user_id: number; phone: string; nickname: string; last_active_at: string; days_since: number }[];
}

function LearningTab() {
  const [error, setError] = useState("");
  const [data, setData] = useState<LearningData | null>(null);
  useEffect(() => {
    adminApi<LearningData>("/admin/analytics/learning?days=30")
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);
  if (!data) return <p className="empty-hint" role="status">{error || "加载中…"}</p>;
  const s = data.summary;
  const cards = [
    { label: "购课学员", value: s.learners_owned, hint: "拥有课程" },
    { label: "已开始学习", value: s.learners_started, hint: "有进度记录" },
    { label: "近 7 天活跃", value: s.learners_active, hint: `活跃窗口 ${data.active_days} 天` },
    { label: "完成课时", value: s.lessons_completed, hint: "累计" },
    { label: "平均完课率", value: fmtPct(s.avg_completion_rate), hint: `${s.courses_with_progress} 门课程有进度` },
    { label: "停滞学员", value: s.stale_count, hint: `> ${data.stale_days} 天无更新` },
  ];
  return (
    <>
      <div className="stat-grid" style={{ gridTemplateColumns: "repeat(6, 1fr)" }}>
        {cards.map((c) => (
          <div key={c.label} className="stat-card">
            <div className="stat-value">{c.value}</div>
            <div className="stat-label">{c.label} <span style={{ opacity: 0.6 }}>· {c.hint}</span></div>
          </div>
        ))}
      </div>

      <div className="panel">
        <h3>课程学习概况（按课程：拥有数 / 开始数 / 完课 / 完课率 / 平均进度 / 近 7 天活跃）</h3>
        <table className="admin-table">
          <thead>
            <tr>
              <th>课程</th><th>节数</th><th>拥有</th><th>已开始</th><th>已完课</th>
              <th>完课率</th><th>平均进度</th><th>近 7 天活跃</th>
            </tr>
          </thead>
          <tbody>
            {data.courses.map((c) => (
              <tr key={c.course_slug}>
                <td>{c.title}<span style={{ color: "var(--text-dim)", marginLeft: 6, fontSize: 12 }}>{c.course_slug}</span></td>
                <td>{c.lessons}</td>
                <td>{c.owned}</td>
                <td>{c.started}</td>
                <td>{c.completed}</td>
                <td>{fmtPct(c.completion_rate)}</td>
                <td>{fmtPct(c.avg_progress)}</td>
                <td>{c.recent_active}</td>
              </tr>
            ))}
            {!data.courses.length && (
              <tr><td colSpan={8} className="empty-hint">暂无课程进度数据</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="stat-grid">
        <div className="panel" style={{ marginBottom: 0 }}>
          <h3>学员进度分布</h3>
          {data.progress_buckets.map((b) => (
            <div key={b.bucket} style={{ display: "flex", alignItems: "center", gap: 12, margin: "6px 0" }}>
              <span style={{ width: 64, fontSize: 13, color: "var(--text-dim)" }}>{b.bucket}</span>
              <div style={{ flex: 1, background: "var(--border)", borderRadius: 8, height: 14, overflow: "hidden" }}>
                <div
                  style={{ width: `${(b.count / Math.max(1, s.learners_started)) * 100}%`, height: "100%", background: "var(--accent)" }}
                />
              </div>
              <span style={{ width: 40, textAlign: "right", fontSize: 13 }}>{b.count}</span>
            </div>
          ))}
          {!s.learners_started && <p className="empty-hint">暂无进度数据</p>}
        </div>
        <div className="panel" style={{ marginBottom: 0 }}>
          <h3>每日活跃学员（近 30 天）</h3>
          <Bars data={data.daily_active} />
        </div>
      </div>

      <div className="panel">
        <h3>停滞学员（超过 {data.stale_days} 天未学习，前 20 名）</h3>
        <table className="admin-table">
          <thead>
            <tr><th>ID</th><th>手机号</th><th>昵称</th><th>最近学习</th><th>停滞天数</th></tr>
          </thead>
          <tbody>
            {data.stale_learners.map((u) => (
              <tr key={u.user_id}>
                <td>{u.user_id}</td>
                <td>{u.phone}</td>
                <td>{u.nickname}</td>
                <td style={{ color: "var(--text-dim)" }}>{fmtDate(u.last_active_at)}</td>
                <td>{u.days_since} 天</td>
              </tr>
            ))}
            {!data.stale_learners.length && (
              <tr><td colSpan={5} className="empty-hint">暂无停滞学员 🎉</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

/* ================= 环境运营 ================= */

interface WorkspacesData {
  range_days: number;
  totals: {
    workspaces: number; running: number; queued: number; error: number;
    gpu_minutes: number; gpu_cost_cents: number;
  };
  status_distribution: { status: string; count: number }[];
  by_course: {
    course_slug: string; title: string; total: number; running: number; queued: number; error: number;
    used_minutes: number; cost_cents: number; start_count: number; start_failed: number; success_rate: number;
  }[];
  by_vendor: {
    vendor: string; label: string; total: number; running: number; queued: number; error: number;
    used_minutes: number; cost_cents: number;
  }[];
  daily_usage_minutes: [string, number][];
  daily_cost_cents: [string, number][];
}

function WorkspacesTab() {
  const [error, setError] = useState("");
  const [data, setData] = useState<WorkspacesData | null>(null);
  useEffect(() => {
    adminApi<WorkspacesData>("/admin/analytics/workspaces?days=30")
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);
  if (!data) return <p className="empty-hint" role="status">{error || "加载中…"}</p>;
  const t = data.totals;
  const cards = [
    { label: "环境总数", value: t.workspaces, hint: "累计创建" },
    { label: "运行中", value: t.running, hint: "含启动中" },
    { label: "排队中", value: t.queued, hint: "等待算力" },
    { label: "异常", value: t.error, hint: "需关注" },
    { label: "近 30 天算力", value: fmtMin(t.gpu_minutes), hint: "GPU 计费分钟" },
    { label: "近 30 天成本", value: fmtCost(t.gpu_cost_cents), hint: "GPU 计费账本" },
  ];
  const exportWorkspaces = () =>
    downloadCsv(
      "云环境-按课程.csv",
      ["课程", "slug", "总数", "运行", "排队", "异常", "使用分钟", "成本(元)", "启动次数", "失败次数", "成功率"],
      data.by_course.map((c) => [
        c.title, c.course_slug, c.total, c.running, c.queued, c.error,
        c.used_minutes, (c.cost_cents / 100).toFixed(2),
        c.start_count, c.start_failed, fmtPct(c.success_rate),
      ])
    );
  return (
    <>
      <div className="stat-grid" style={{ gridTemplateColumns: "repeat(6, 1fr)" }}>
        {cards.map((c) => (
          <div key={c.label} className="stat-card">
            <div className="stat-value">{c.value}</div>
            <div className="stat-label">{c.label} <span style={{ opacity: 0.6 }}>· {c.hint}</span></div>
          </div>
        ))}
      </div>

      <div className="stat-grid" style={{ gridTemplateColumns: "2fr 3fr" }}>
        <div className="panel" style={{ marginBottom: 0 }}>
          <h3>环境状态分布</h3>
          {data.status_distribution.map((r) => (
            <div key={r.status} style={{ display: "flex", alignItems: "center", gap: 12, margin: "6px 0" }}>
              <span style={{ width: 60, fontSize: 13, color: "var(--text-dim)" }}>
                {STATUS_LABEL[r.status] ?? r.status}
              </span>
              <div style={{ flex: 1, background: "var(--border)", borderRadius: 8, height: 14, overflow: "hidden" }}>
                <div
                  style={{ width: `${(r.count / Math.max(1, t.workspaces)) * 100}%`, height: "100%", background: "var(--accent)" }}
                />
              </div>
              <span style={{ width: 40, textAlign: "right", fontSize: 13 }}>{r.count}</span>
            </div>
          ))}
          {!t.workspaces && <p className="empty-hint">暂无环境</p>}
        </div>
        <div className="panel" style={{ marginBottom: 0 }}>
          <h3>按厂商用量与成本</h3>
          <table className="admin-table">
            <thead>
              <tr><th>厂商</th><th>环境数</th><th>运行</th><th>排队</th><th>异常</th><th>使用时长</th><th>成本</th></tr>
            </thead>
            <tbody>
              {data.by_vendor.map((v) => (
                <tr key={v.vendor}>
                  <td>{v.label}</td>
                  <td>{v.total}</td>
                  <td>{v.running}</td>
                  <td>{v.queued}</td>
                  <td>{v.error}</td>
                  <td>{fmtMin(v.used_minutes)}</td>
                  <td>{fmtCost(v.cost_cents)}</td>
                </tr>
              ))}
              {!data.by_vendor.length && (
                <tr><td colSpan={7} className="empty-hint">暂无数据</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="panel">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 style={{ margin: 0 }}>按课程用量与成本</h3>
          <button className="btn btn-ghost" onClick={exportWorkspaces}>导出 CSV</button>
        </div>
        <table className="admin-table" style={{ marginTop: 12 }}>
          <thead>
            <tr>
              <th>课程</th><th>环境数</th><th>运行</th><th>排队</th><th>异常</th>
              <th>使用时长</th><th>成本</th><th>启动成功率</th>
            </tr>
          </thead>
          <tbody>
            {data.by_course.map((c) => (
              <tr key={c.course_slug}>
                <td>{c.title}<span style={{ color: "var(--text-dim)", marginLeft: 6, fontSize: 12 }}>{c.course_slug}</span></td>
                <td>{c.total}</td>
                <td>{c.running}</td>
                <td>{c.queued}</td>
                <td>{c.error}</td>
                <td>{fmtMin(c.used_minutes)}</td>
                <td>{fmtCost(c.cost_cents)}</td>
                <td>
                  {fmtPct(c.success_rate)}
                  <span style={{ color: "var(--text-dim)", marginLeft: 6, fontSize: 12 }}>
                    ({c.start_count - c.start_failed}/{c.start_count})
                  </span>
                </td>
              </tr>
            ))}
            {!data.by_course.length && (
              <tr><td colSpan={8} className="empty-hint">暂无环境数据</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="stat-grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
        <div className="panel" style={{ marginBottom: 0 }}>
          <h3>每日算力使用分钟（近 {data.range_days} 天）</h3>
          <Bars data={data.daily_usage_minutes} />
        </div>
        <div className="panel" style={{ marginBottom: 0 }}>
          <h3>每日算力成本（元，近 {data.range_days} 天）</h3>
          <Bars data={data.daily_cost_cents.map(([d, v]) => [d, Math.round(v / 100)])} />
        </div>
      </div>
    </>
  );
}

/* ================= 学员分析 ================= */

interface LearnerItem {
  id: number; phone: string; nickname: string; created_at: string;
  courses_owned: number; lessons_started: number; lessons_completed: number;
  last_active_at: string | null; days_since_active: number | null;
  active: boolean; stale: boolean;
  ws_used_minutes: number; ws_cost_cents: number; ws_status: string | null;
}

interface LearnersData {
  total: number; page: number; page_size: number; active_days: number; stale_days: number;
  items: LearnerItem[];
}

interface LearnerDetail {
  user: { id: number; phone: string; nickname: string; created_at: string; days_since_register: number };
  orders: {
    order_no: string; course_id: number; amount_cents: number; status: string;
    channel: string; created_at: string; paid_at: string | null;
  }[];
  courses: {
    course_slug: string; title: string; lessons: number; lessons_completed: number;
    lessons_started: number; progress: number; completed: boolean;
    last_active_at: string | null;
    workspace: {
      id: number; status: string; used_minutes: number; cost_cents: number; remaining_minutes: number | null;
    } | null;
  }[];
}

const ACTIVE_FILTERS: [string, string][] = [
  ["all", "全部"],
  ["active", "近 7 天活跃"],
  ["stale", "停滞 > 14 天"],
  ["unstarted", "未开始"],
];

function LearnersTab() {
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [active, setActive] = useState("all");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<LearnersData | null>(null);
  const [detail, setDetail] = useState<LearnerDetail | null>(null);
  const [detailError, setDetailError] = useState("");

  const load = useCallback(() => {
    const params = new URLSearchParams({ q, active, page: String(page), page_size: "20" });
    adminApi<LearnersData>(`/admin/analytics/learners?${params}`)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [q, active, page]);
  useEffect(load, [load]);

  const openDetail = (id: number) => {
    setDetailError("");
    setDetail(null);
    adminApi<LearnerDetail>(`/admin/analytics/learners/${id}`)
      .then(setDetail)
      .catch((e) => setDetailError(e.message));
  };

  const exportCsv = async () => {
    const all = await adminApi<LearnersData>(
      `/admin/analytics/learners?q=${encodeURIComponent(q)}&active=${active}&page=1&page_size=2000`
    );
    downloadCsv(
      "学员分析.csv",
      ["ID", "手机号", "昵称", "注册时间", "拥有课程", "已学课时", "完成课时", "最近活跃", "活跃", "停滞", "环境使用分钟", "环境成本(元)", "环境状态"],
      all.items.map((u) => [
        u.id, u.phone, u.nickname, fmtDate(u.created_at),
        u.courses_owned, u.lessons_started, u.lessons_completed, fmtDate(u.last_active_at),
        u.active ? "是" : "否", u.stale ? "是" : "否",
        u.ws_used_minutes, (u.ws_cost_cents / 100).toFixed(2),
        u.ws_status ? STATUS_LABEL[u.ws_status] ?? u.ws_status : "无",
      ])
    );
  };

  return (
    <>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", marginBottom: 16 }}>
        <input
          placeholder="搜索手机号 / 昵称"
          value={q}
          onChange={(e) => { setQ(e.target.value); setPage(1); }}
          style={{
            width: 240, background: "var(--bg)", border: "1px solid var(--border)",
            borderRadius: 8, color: "var(--text)", padding: "8px 12px", fontSize: 14, outline: "none",
          }}
        />
        <div style={{ display: "flex", gap: 6 }}>
          {ACTIVE_FILTERS.map(([k, label]) => (
            <button
              key={k}
              className={`btn ${active === k ? "btn-primary" : "btn-ghost"}`}
              onClick={() => { setActive(k); setPage(1); }}
            >
              {label}
            </button>
          ))}
        </div>
        <button className="btn btn-ghost" onClick={exportCsv}>导出全部 CSV</button>
      </div>

      {error && <p className="form-error" role="alert">{error}</p>}

      <div className="stat-grid" style={{ gridTemplateColumns: "repeat(4, 1fr)" }}>
        <div className="stat-card"><div className="stat-value">{data?.total ?? "—"}</div>
          <div className="stat-label">筛选结果</div></div>
        <div className="stat-card"><div className="stat-value">{data?.items.filter((u) => u.active).length ?? "—"}</div>
          <div className="stat-label">本页活跃</div></div>
        <div className="stat-card"><div className="stat-value">{data?.items.filter((u) => u.stale).length ?? "—"}</div>
          <div className="stat-label">本页停滞</div></div>
        <div className="stat-card"><div className="stat-value">{(data?.items.length ?? 0) + " 人/页"}</div>
          <div className="stat-label">分页</div></div>
      </div>

      <div className="panel">
        <table className="admin-table">
          <thead>
            <tr>
              <th>ID</th><th>手机号</th><th>昵称</th><th>课程</th><th>学习进度</th>
              <th>最近活跃</th><th>状态</th><th>环境使用</th><th>操作</th>
            </tr>
          </thead>
          <tbody>
            {(data?.items ?? []).map((u) => (
              <tr key={u.id}>
                <td>{u.id}</td>
                <td>{u.phone}</td>
                <td>{u.nickname}</td>
                <td>{u.courses_owned} 门</td>
                <td>{u.lessons_completed}/{u.lessons_started} 节</td>
                <td style={{ color: "var(--text-dim)" }}>
                  {fmtDate(u.last_active_at)}
                  {u.days_since_active !== null && <span style={{ marginLeft: 6, fontSize: 12 }}>({u.days_since_active}d)</span>}
                </td>
                <td>
                  {!u.lessons_started ? (
                    <span className="badge-lock">未开始</span>
                  ) : u.active ? (
                    <span className="badge-free">活跃</span>
                  ) : u.stale ? (
                    <span className="badge-lock">停滞</span>
                  ) : (
                    <span className="badge-free">学习中</span>
                  )}
                </td>
                <td>
                  {u.ws_status ? (
                    <span style={{ fontSize: 12.5 }}>
                      {STATUS_LABEL[u.ws_status] ?? u.ws_status} · {fmtMin(u.ws_used_minutes)} · {fmtCost(u.ws_cost_cents)}
                    </span>
                  ) : (
                    <span style={{ color: "var(--text-dim)", fontSize: 12.5 }}>未使用</span>
                  )}
                </td>
                <td>
                  <button className="btn btn-ghost" onClick={() => openDetail(u.id)}>详情</button>
                </td>
              </tr>
            ))}
            {data && !data.items.length && (
              <tr><td colSpan={9} className="empty-hint">无匹配学员</td></tr>
            )}
          </tbody>
        </table>
        {data && data.total > data.page_size && (
          <div style={{ display: "flex", gap: 12, alignItems: "center", marginTop: 16 }}>
            <button className="btn btn-ghost" disabled={data.page <= 1} onClick={() => setPage(data.page - 1)}>
              上一页
            </button>
            <span style={{ fontSize: 13, color: "var(--text-dim)" }}>
              第 {data.page} / {Math.ceil(data.total / data.page_size)} 页（共 {data.total} 人）
            </span>
            <button
              className="btn btn-ghost"
              disabled={data.page * data.page_size >= data.total}
              onClick={() => setPage(data.page + 1)}
            >
              下一页
            </button>
          </div>
        )}
      </div>

      {detailError && <p className="form-error" role="alert">{detailError}</p>}
      {detail && (
        <div className="panel">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ margin: 0 }}>
              学员详情 · {detail.user.nickname || detail.user.phone}
            </h3>
            <button className="btn btn-ghost" onClick={() => setDetail(null)}>关闭</button>
          </div>
          <p style={{ color: "var(--text-dim)", fontSize: 13, margin: "10px 0 0" }}>
            ID {detail.user.id} · 手机号 {detail.user.phone} · 注册于 {fmtDate(detail.user.created_at)}
            （已注册 {detail.user.days_since_register} 天）
          </p>

          <h3 style={{ marginTop: 18 }}>订单（{detail.orders.length}）</h3>
          <table className="admin-table">
            <thead>
              <tr><th>订单号</th><th>课程 ID</th><th>金额</th><th>状态</th><th>渠道</th><th>下单</th><th>支付</th></tr>
            </thead>
            <tbody>
              {detail.orders.map((o) => (
                <tr key={o.order_no}>
                  <td>{o.order_no}</td>
                  <td>#{o.course_id}</td>
                  <td>{fmtCost(o.amount_cents)}</td>
                  <td>{o.status}</td>
                  <td>{o.channel}</td>
                  <td style={{ color: "var(--text-dim)" }}>{fmtDate(o.created_at)}</td>
                  <td style={{ color: "var(--text-dim)" }}>{fmtDate(o.paid_at)}</td>
                </tr>
              ))}
              {!detail.orders.length && (
                <tr><td colSpan={7} className="empty-hint">暂无订单</td></tr>
              )}
            </tbody>
          </table>

          <h3 style={{ marginTop: 18 }}>各课程进度与环境（{detail.courses.length}）</h3>
          <table className="admin-table">
            <thead>
              <tr>
                <th>课程</th><th>节数</th><th>已完成</th><th>进度</th><th>最近学习</th>
                <th>环境状态</th><th>使用时长</th><th>成本</th>
              </tr>
            </thead>
            <tbody>
              {detail.courses.map((c) => (
                <tr key={c.course_slug}>
                  <td>{c.title}</td>
                  <td>{c.lessons}</td>
                  <td>{c.lessons_completed}/{c.lessons_started}</td>
                  <td>
                    {fmtPct(c.progress)}
                    {c.completed && <span className="badge-free" style={{ marginLeft: 8 }}>已完课</span>}
                  </td>
                  <td style={{ color: "var(--text-dim)" }}>{fmtDate(c.last_active_at)}</td>
                  {c.workspace ? (
                    <>
                      <td>{STATUS_LABEL[c.workspace.status] ?? c.workspace.status}</td>
                      <td>{fmtMin(c.workspace.used_minutes)}</td>
                      <td>{fmtCost(c.workspace.cost_cents)}</td>
                    </>
                  ) : (
                    <>
                      <td style={{ color: "var(--text-dim)" }}>未开通</td>
                      <td>—</td>
                      <td>—</td>
                    </>
                  )}
                </tr>
              ))}
              {!detail.courses.length && (
                <tr><td colSpan={8} className="empty-hint">暂无课程</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
