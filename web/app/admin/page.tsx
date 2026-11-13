"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AnalyticsPanel } from "./analytics";
import { WorkspacePanel } from "./workspace-panel";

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

interface Totals {
  users: number;
  paid_orders: number;
  revenue_cents: number;
  completion_rate: number;
  conversion_rate: number;
}

const TABS = [
  { key: "dashboard", label: "数据看板" },
  { key: "analytics", label: "运营数据" },
  { key: "workspaces", label: "算力环境" },
  { key: "courses", label: "课程管理" },
  { key: "orders", label: "订单" },
  { key: "learners", label: "学员" },
  { key: "content", label: "内容分发" },
  { key: "coursegen", label: "课程生成" },
] as const;

export default function AdminPage() {
  const router = useRouter();
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("dashboard");

  useEffect(() => {
    if (!localStorage.getItem("admin_token")) router.push("/admin/login");
  }, [router]);

  return (
    <div className="admin-shell">
      <aside className="admin-side">
        <h2 style={{ fontSize: 17, padding: "20px 20px 12px" }}>运营后台</h2>
        <nav>
          {TABS.map((t) => (
            <button
              key={t.key}
              className={`side-item ${tab === t.key ? "active" : ""}`}
              onClick={() => setTab(t.key)}
            >
              {t.label}
            </button>
          ))}
        </nav>
        <button
          className="side-item"
          style={{ marginTop: "auto", color: "#f87171" }}
          onClick={() => {
            localStorage.removeItem("admin_token");
            router.push("/admin/login");
          }}
        >
          退出
        </button>
      </aside>
      <main className="admin-main">
        {tab === "dashboard" && <Dashboard />}
        {tab === "analytics" && <AnalyticsPanel />}
        {tab === "workspaces" && <WorkspacePanel />}
        {tab === "courses" && <Courses />}
        {tab === "orders" && <Orders />}
        {tab === "learners" && <Learners />}
        {tab === "content" && <ContentDist />}
        {tab === "coursegen" && <CourseGen />}
      </main>
    </div>
  );
}

/* ---------------- Dashboard ---------------- */

function Dashboard() {
  const [error, setError] = useState("");
  const [data, setData] = useState<{
    totals: Totals;
    series: Record<string, [string, number][]>;
  } | null>(null);
  useEffect(() => {
    adminApi<{ totals: Totals; series: Record<string, [string, number][]> }>(
      "/admin/dashboard?days=30"
    )
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);
  if (!data) return <p className="empty-hint" role="status">{error || "加载中…"}</p>;
  const t = data.totals;
  const cards = [
    { label: "注册学员", value: t.users, hint: "累计" },
    { label: "支付订单", value: t.paid_orders, hint: "累计" },
    { label: "总营收", value: `¥${(t.revenue_cents / 100).toFixed(0)}`, hint: "累计" },
    { label: "转化率", value: `${(t.conversion_rate * 100).toFixed(1)}%`, hint: "付费/注册" },
    { label: "完课率", value: `${(t.completion_rate * 100).toFixed(1)}%`, hint: "完成/观看" },
  ];
  return (
    <section>
      <h1 style={{ fontSize: 24, marginBottom: 20 }}>数据看板（近 30 天）</h1>
      <div className="stat-grid">
        {cards.map((c) => (
          <div key={c.label} className="stat-card">
            <div className="stat-value">{c.value}</div>
            <div className="stat-label">
              {c.label} <span style={{ opacity: 0.6 }}>· {c.hint}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="panel">
        <h3>每日新增注册</h3>
        <Bars data={data.series.new_users ?? []} />
        <h3>每日营收（元）</h3>
        <Bars data={(data.series.revenue_cents ?? []).map(([d, v]) => [d, Math.round(v / 100)])} />
      </div>
    </section>
  );
}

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

/* ---------------- Courses ---------------- */

interface AdminCourse {
  id: number;
  slug: string;
  title: string;
  price_cents: number;
  published: boolean;
  difficulty: string;
}

function Courses() {
  const [list, setList] = useState<AdminCourse[] | null>(null);
  const [saving, setSaving] = useState<number | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    adminApi<AdminCourse[]>("/admin/courses").then(setList).catch((e) => setError(e.message));
  }, []);

  async function togglePublish(course: AdminCourse) {
    setSaving(course.id);
    setError("");
    try {
    await adminApi(`/admin/courses/${course.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        slug: course.slug,
        title: course.title,
        price_cents: course.price_cents,
        published: !course.published,
      }),
    });
    setList((prev) =>
      prev ? prev.map((c) => (c.id === course.id ? { ...c, published: !c.published } : c)) : prev
    );
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存失败");
    } finally { setSaving(null); }
  }

  if (!list) return <p className="empty-hint" role="status">{error || "加载中…"}</p>;
  return (
    <section>
      <h1 style={{ fontSize: 24, marginBottom: 20 }}>课程管理</h1>
      {error && <p className="form-error" role="alert">{error}</p>}
      <table className="admin-table">
        <thead>
          <tr>
            <th>ID</th><th>标题</th><th>Slug</th><th>价格</th><th>状态</th><th>操作</th>
          </tr>
        </thead>
        <tbody>
          {list.map((c) => (
            <tr key={c.id}>
              <td>{c.id}</td>
              <td>{c.title}</td>
              <td style={{ color: "var(--text-dim)" }}>{c.slug}</td>
              <td>¥{(c.price_cents / 100).toFixed(0)}</td>
              <td>
                <span className={c.published ? "badge-free" : "badge-lock"}>
                  {c.published ? "已上架" : "草稿"}
                </span>
              </td>
              <td>
                <button className="btn btn-ghost" onClick={() => togglePublish(c)} disabled={saving === c.id}>
                  {c.published ? "下架" : "上架"}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/* ---------------- Orders ---------------- */

function Orders() {
  const [error, setError] = useState("");
  const [data, setData] = useState<{ total: number; items: Record<string, string | number>[] } | null>(null);
  useEffect(() => {
    adminApi<{ total: number; items: Record<string, string | number>[] }>("/admin/orders")
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);
  if (!data) return <p className="empty-hint" role="status">{error || "加载中…"}</p>;
  return (
    <section>
      <h1 style={{ fontSize: 24, marginBottom: 20 }}>订单（共 {data.total}）</h1>
      <table className="admin-table">
        <thead>
          <tr><th>订单号</th><th>用户</th><th>金额</th><th>状态</th><th>渠道</th><th>时间</th></tr>
        </thead>
        <tbody>
          {data.items.map((o) => (
            <tr key={String(o.order_no)}>
              <td>{o.order_no}</td>
              <td>#{o.user_id}</td>
              <td>¥{(Number(o.amount_cents) / 100).toFixed(0)}</td>
              <td>{o.status}</td>
              <td>{o.channel}</td>
              <td style={{ color: "var(--text-dim)" }}>{String(o.created_at).slice(0, 16)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/* ---------------- Learners ---------------- */

function Learners() {
  const [error, setError] = useState("");
  const [data, setData] = useState<{ total: number; items: Record<string, string | number>[] } | null>(null);
  useEffect(() => {
    adminApi<{ total: number; items: Record<string, string | number>[] }>("/admin/learners")
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);
  if (!data) return <p className="empty-hint" role="status">{error || "加载中…"}</p>;
  return (
    <section>
      <h1 style={{ fontSize: 24, marginBottom: 20 }}>学员（共 {data.total}）</h1>
      <table className="admin-table">
        <thead>
          <tr><th>ID</th><th>手机号</th><th>昵称</th><th>拥有课程</th><th>完成节数</th><th>注册时间</th></tr>
        </thead>
        <tbody>
          {data.items.map((u) => (
            <tr key={String(u.id)}>
              <td>{u.id}</td>
              <td>{u.phone}</td>
              <td>{u.nickname}</td>
              <td>{u.courses_owned}</td>
              <td>{u.lessons_completed}</td>
              <td style={{ color: "var(--text-dim)" }}>{String(u.created_at).slice(0, 16)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/* ---------------- ContentDist ---------------- */

const PLATFORM_LABELS: Record<string, string> = {
  wechat: "公众号",
  douyin: "抖音",
  xhs: "小红书",
  bili: "B站",
};

const STATUS_BADGE: Record<string, string> = {
  draft: "badge-lock",
  scheduled: "badge-free",
  published: "badge-free",
};

interface ContentItem {
  id: number;
  title: string;
  platform: string;
  status: string;
  body: string;
  scheduled_at: string | null;
  published_url: string;
  course_id: number | null;
}

function ContentDist() {
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  const [list, setList] = useState<ContentItem[] | null>(null);
  const [form, setForm] = useState({ title: "", platform: "wechat", body: "" });

  const load = useCallback(() => {
    adminApi<{ items: ContentItem[] }>("/admin/content/items")
      .then((d) => setList(d.items))
      .catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  async function act(fn: () => Promise<unknown>) {
    setBusy(true); setActionError("");
    try { await fn(); load(); } catch (e) {
      setActionError(e instanceof Error ? e.message : "操作失败");
    } finally { setBusy(false); }
  }

  const create = () =>
    act(async () => {
      if (!form.title.trim()) throw new Error("请填写标题");
      await adminApi("/admin/content/items", {
        method: "POST",
        body: JSON.stringify({ ...form, body: form.body.trim() }),
      });
      setForm({ title: "", platform: form.platform, body: "" });
    });

  const publish = (item: ContentItem) =>
    act(() =>
      adminApi(`/admin/content/items/${item.id}/publish`, { method: "POST" }).then(() =>
        alertIfMock(item)
      )
    );

  const publishDue = () =>
    act(async () => {
      const r = await adminApi<{ attempted: number; published: number }>(
        "/admin/content/publish-due?confirm=true",
        { method: "POST" }
      );
      window.alert(`到期稿件：${r.attempted} 篇尝试，${r.published} 篇发布成功`);
    });

  const schedule = (item: ContentItem, whenLocal: string) =>
    act(() => {
      if (!whenLocal) throw new Error("请先选择排期时间");
      return adminApi(`/admin/content/items/${item.id}/schedule`, {
        method: "POST",
        body: JSON.stringify({ scheduled_at: new Date(whenLocal).toISOString() }),
      });
    });

  function alertIfMock(item: ContentItem) {
    window.alert(
      item.platform === "wechat"
        ? "已推送到公众号草稿箱（未配置凭证时为本地 mock 记录），请到 MP 控制台查看并群发。"
        : `已记录到 ${PLATFORM_LABELS[item.platform] ?? item.platform} 分发日志（该平台暂未接 API）。`
    );
  }

  if (!list) return <p className="empty-hint" role="status">{error || "加载中…"}</p>;
  return (
    <section>
      <h1 style={{ fontSize: 24, marginBottom: 8 }}>内容分发</h1>
      <p style={{ color: "var(--text-dim)", fontSize: 13.5, marginBottom: 16 }}>
        素材库 → 排期 → 发布。公众号走草稿箱 API（需在 server 配置
        WECHAT_MP_APP_ID/SECRET/THUMB_MEDIA_ID），其余平台暂为记录式 mock。
      </p>
      {error && <p className="form-error" role="alert">{error}</p>}
      {actionError && <p className="form-error" role="alert">{actionError}</p>}

      <div className="panel" style={{ marginBottom: 20 }}>
        <h3>新建素材</h3>
        <div style={{ display: "grid", gap: 12, marginTop: 12 }}>
          <div style={{ display: "flex", gap: 12 }}>
            <input
              className="field-input" style={{ flex: 2 }}
              placeholder="标题"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
            <select
              value={form.platform}
              onChange={(e) => setForm({ ...form, platform: e.target.value })}
            >
              {Object.entries(PLATFORM_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>
          <textarea
            rows={5}
            placeholder="正文（公众号会转成草稿 HTML，其余平台原样记录）"
            value={form.body}
            onChange={(e) => setForm({ ...form, body: e.target.value })}
            style={{
              width: "100%", background: "var(--bg)", border: "1px solid var(--border)",
              borderRadius: 8, color: "var(--text)", padding: "10px 14px", fontSize: 14,
            }}
          />
          <button className="btn btn-primary" onClick={create} disabled={busy} style={{ justifySelf: "start" }}>
            保存草稿
          </button>
        </div>
      </div>

      <div style={{ marginBottom: 12, display: "flex", gap: 12, alignItems: "center" }}>
        <button className="btn btn-ghost" onClick={publishDue} disabled={busy}>
          发布全部到期稿件
        </button>
      </div>

      <table className="admin-table">
        <thead>
          <tr><th>ID</th><th>标题</th><th>平台</th><th>状态</th><th>排期时间</th><th>操作</th></tr>
        </thead>
        <tbody>
          {list.map((item) => (
            <tr key={item.id}>
              <td>{item.id}</td>
              <td style={{ maxWidth: 260, overflowWrap: "anywhere" }}>{item.title}</td>
              <td>{PLATFORM_LABELS[item.platform] ?? item.platform}</td>
              <td>
                <span className={STATUS_BADGE[item.status] ?? "badge-lock"}>
                  {item.status === "draft" ? "草稿" : item.status === "scheduled" ? "已排期" : "已发布"}
                </span>
              </td>
              <td style={{ color: "var(--text-dim)" }}>
                {item.scheduled_at ? item.scheduled_at.slice(0, 16).replace("T", " ") : "—"}
              </td>
              <td>
                {item.status !== "published" ? (
                  <ScheduleCell item={item} busy={busy} onSchedule={schedule} onPublish={publish} />
                ) : item.published_url ? (
                  <span style={{ color: "var(--text-dim)", fontSize: 12.5 }}>{item.published_url}</span>
                ) : (
                  <span style={{ color: "var(--text-dim)", fontSize: 12.5 }}>草稿箱待群发</span>
                )}
              </td>
            </tr>
          ))}
          {!list.length && (
            <tr><td colSpan={6} className="empty-hint">还没有素材，先在上方新建一篇。</td></tr>
          )}
        </tbody>
      </table>
    </section>
  );
}

function ScheduleCell({
  item,
  busy,
  onSchedule,
  onPublish,
}: {
  item: ContentItem;
  busy: boolean;
  onSchedule: (item: ContentItem, whenLocal: string) => Promise<void>;
  onPublish: (item: ContentItem) => Promise<void>;
}) {
  const [when, setWhen] = useState("");
  return (
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      <input
        type="datetime-local"
        aria-label={`排期时间 ${item.title}`}
        value={when}
        onChange={(e) => setWhen(e.target.value)}
        style={{ fontSize: 12.5, padding: "4px 8px" }}
      />
      <button className="btn btn-ghost" onClick={() => onSchedule(item, when)} disabled={busy}>
        排期
      </button>
      <button className="btn btn-primary" onClick={() => onPublish(item)} disabled={busy}>
        立即发布
      </button>
    </div>
  );
}

/* ---------------- CourseGen ---------------- */

function CourseGen() {
  const [json, setJson] = useState(JSON.stringify(DEFAULT_GEN_SPEC, null, 2));
  const [result, setResult] = useState<string>("");
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    setResult("");
    try {
      const spec = JSON.parse(json);
      const body = await adminApi<Record<string, unknown>>("/admin/coursegen/run", {
        method: "POST",
        body: JSON.stringify(spec),
      });
      setResult(JSON.stringify(body, null, 2));
    } catch (e) {
      setResult(`错误: ${e instanceof Error ? e.message : String(e)}`);
    } finally { setBusy(false); }
  }

  return (
    <section>
      <h1 style={{ fontSize: 24, marginBottom: 8 }}>课程生成（Agent 流水线）</h1>
      <p style={{ color: "var(--text-dim)", fontSize: 13.5, marginBottom: 16 }}>
        按规则/模板从网页源抓取并生成草稿课程。域名白名单、页数上限、请求间隔在下方 spec 中约束。
      </p>
      <textarea
        className="gen-input"
        value={json}
        onChange={(e) => setJson(e.target.value)}
        rows={20}
        spellCheck={false}
      />
      <button className="btn btn-primary" style={{ marginTop: 12 }} onClick={run} disabled={busy}>
        {busy ? "生成中…" : "运行生成"}
      </button>
      {result && (
        <div className="panel" style={{ marginTop: 20 }}>
          <h3>结果</h3>
          <pre className="gen-result">{result}</pre>
        </div>
      )}
    </section>
  );
}

const DEFAULT_GEN_SPEC = {
  crawl: {
    urls: ["https://docs.spring.io/spring-ai/reference/index.html"],
    allowed_domains: ["spring.io", "docs.spring.io"],
    max_pages: 5,
    delay_s: 1.0,
  },
  topic_keywords: {
    agent: ["agent", "tool", "chat"],
    rag: ["embedding", "retrieval", "vector"],
  },
  chapter_by_tag: {
    agent: "第一章 Agent",
    rag: "第二章 RAG",
  },
  default_chapter: "附录",
  meta: {
    title: "Spring AI 入门",
    slug: "spring-ai-101",
    subtitle: "由 Agent 流水线生成的草稿课程",
    price_cents: 0,
    difficulty: "beginner",
    tags: ["AI"],
  },
};
