"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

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
  { key: "courses", label: "课程管理" },
  { key: "orders", label: "订单" },
  { key: "learners", label: "学员" },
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
        {tab === "courses" && <Courses />}
        {tab === "orders" && <Orders />}
        {tab === "learners" && <Learners />}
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
