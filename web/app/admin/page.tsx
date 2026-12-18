"use client";

import { type FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AnalyticsPanel } from "./analytics";
import { WorkspacePanel } from "./workspace-panel";
import { SupportInbox } from "./support-inbox";
import { Operations } from "./operations";
import { CourseReview } from "./course-review";
import { adminApi, adminLoginHref } from "./admin-api";
import { PasswordSettings } from "./password-settings";
import "./mobile-operations.css";

interface Totals {
  users: number;
  paid_orders: number;
  revenue_cents: number;
  completion_rate: number;
  conversion_rate: number;
}

const TABS = [
  { key: "operations", label: "待办", operator: true, primary: true },
  { key: "support", label: "客服工单", operator: true, primary: true },
  { key: "enterprise", label: "企业咨询", operator: true, primary: true },
  { key: "review", label: "上架审核", operator: true, primary: true },
  { key: "courses", label: "课程管理", operator: false, primary: false },
  { key: "orders", label: "订单", operator: false, primary: false },
  { key: "workspaces", label: "算力环境", operator: true, primary: false },
  { key: "dashboard", label: "数据看板", operator: false, primary: false },
  { key: "analytics", label: "运营数据", operator: false, primary: false },
  { key: "learners", label: "学员", operator: false, primary: false },
  { key: "content", label: "内容分发", operator: false, primary: false },
  { key: "coursegen", label: "课程生成", operator: false, primary: false },
] as const;

type Tab = (typeof TABS)[number]["key"];
type AdminProfile = { role: "owner" | "ops" | "ta"; username: string };

export default function AdminPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<AdminProfile | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("operations");
  const [ticketId, setTicketId] = useState<string>();

  useEffect(() => {
    if (!localStorage.getItem("admin_token")) {
      router.replace(adminLoginHref());
      return;
    }
    const controller = new AbortController();
    adminApi<AdminProfile>("/admin/me", { signal: controller.signal }).then((account) => {
      if (controller.signal.aborted) return;
      const params = new URLSearchParams(window.location.search);
      const requested = TABS.find((item) => item.key === params.get("tab") && (!item.operator || account.role !== "ta"));
      setTab(requested?.key ?? (account.role === "ta" ? "dashboard" : "operations"));
      setTicketId(params.get("ticket") ?? undefined);
      setProfile(account);
    }).catch((reason: Error) => { if (!controller.signal.aborted) setError(reason.message); });
    return () => controller.abort();
  }, [router]);

  function navigate(nextTab: Tab, nextTicket?: string) {
    const url = new URL(window.location.href);
    url.searchParams.set("tab", nextTab);
    if (nextTicket) url.searchParams.set("ticket", nextTicket);
    else url.searchParams.delete("ticket");
    window.history.replaceState(null, "", url);
    setTab(nextTab);
    setTicketId(nextTicket);
    window.scrollTo({ top: 0 });
  }

  function signOut() {
    localStorage.removeItem("admin_token");
    router.replace("/admin/login");
  }

  if (!profile) return <div className="container ops-load" role="status">{error || "正在读取运营账号…"}</div>;
  const canOperate = profile.role !== "ta";
  const visibleTabs = TABS.filter((item) => !item.operator || canOperate);
  const primary = visibleTabs.filter((item) => item.primary);
  const other = visibleTabs.filter((item) => !item.primary);

  return (
    <div className="admin-shell ops-shell">
      <aside className="admin-side ops-desktop-nav">
        <div className="ops-account"><strong>HoBel 运营后台</strong><span>{profile.username}</span></div>
        <nav aria-label="后台功能">{visibleTabs.map((item) => (
          <button key={item.key} type="button" className={`side-item ${tab === item.key ? "active" : ""}`} aria-current={tab === item.key ? "page" : undefined} onClick={() => navigate(item.key)}>{item.label}</button>
        ))}</nav>
        <PasswordSettings onChanged={() => router.replace("/admin/login?password=changed")} />
        <button className="side-item ops-signout" type="button" onClick={signOut}>退出</button>
      </aside>
      <header className="ops-mobile-nav">
        <div className="ops-account"><strong>HoBel 运营后台</strong><button type="button" onClick={signOut}>退出</button></div>
        {primary.length > 0 && <nav aria-label="常用功能">{primary.map((item) => (
          <button key={item.key} type="button" aria-current={tab === item.key ? "page" : undefined} onClick={() => navigate(item.key)}>{item.label}</button>
        ))}</nav>}
        <div className="ops-tools">
          <PasswordSettings onChanged={() => router.replace("/admin/login?password=changed")} />
          <label><span className="sr-only">更多运营功能</span><select value={other.some((item) => item.key === tab) ? tab : ""} onChange={(event) => { if (event.target.value) navigate(event.target.value as Tab); }}>
            <option value="">更多运营功能</option>
            {other.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
          </select></label>
          <details><summary>添加到主屏幕</summary><p>iPhone 在 Safari 分享菜单选择「添加到主屏幕」。安卓在 Chrome 菜单选择「安装和创建快捷方式」。</p></details>
        </div>
      </header>
      <div className="admin-main ops-main">
        {tab === "operations" && <Operations onOpen={navigate} />}
        {tab === "dashboard" && <Dashboard />}
        {tab === "analytics" && <AnalyticsPanel />}
        {tab === "workspaces" && <WorkspacePanel />}
        {(tab === "courses" || tab === "review") && <CourseReview key={tab} pendingOnly={tab === "review"} canOperate={canOperate} canDecide={profile.role === "owner"} />}
        {tab === "orders" && <Orders canOperate={canOperate} />}
        {(tab === "support" || tab === "enterprise") && <SupportInbox key={tab} ticketId={ticketId} enterprise={tab === "enterprise"} selectTicket={(id) => navigate(tab, id)} />}
        {tab === "learners" && <Learners />}
        {tab === "content" && <ContentDist />}
        {tab === "coursegen" && <CourseGen />}
      </div>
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

/* ---------------- Orders ---------------- */

function Orders({ canOperate }: { canOperate: boolean }) {
  const [error, setError] = useState("");
  const [recording, setRecording] = useState("");
  const [data, setData] = useState<{ total: number; items: Record<string, string | number | null>[] } | null>(null);
  useEffect(() => {
    adminApi<{ total: number; items: Record<string, string | number | null>[] }>("/admin/orders")
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);

  async function recordRefund(event: FormEvent<HTMLFormElement>, orderNo: string) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (recording || form.get("confirmed") !== "on") return;
    const reference = String(form.get("reference") ?? "").trim();
    setRecording(orderNo);
    setError("");
    try {
      const updated = await adminApi<{ status: string; refund_reference: string }>(
        `/admin/orders/${encodeURIComponent(orderNo)}/refund`,
        { method: "POST", body: JSON.stringify({ reference, confirmed: true }) },
      );
      setData((current) => current && {
        ...current,
        items: current.items.map((order) => order.order_no === orderNo ? { ...order, ...updated } : order),
      });
    } catch {
      setError("退款登记失败，请核对订单状态和退款凭证号。");
    } finally {
      setRecording("");
    }
  }

  if (!data) return <p className="empty-hint" role="status">{error || "加载中…"}</p>;
  return (
    <section>
      <h1 style={{ fontSize: 24, marginBottom: 20 }}>订单（共 {data.total}）</h1>
      {error && <p role="alert">{error}</p>}
      <div className="ops-order-list">
        {data.items.map((o) => (
          <article className="ops-card ops-order-card" key={String(o.order_no)}>
            <div className="ops-section-head"><strong>订单 {o.order_no}</strong><span className="ops-state">{({ paid: "已支付", pending: "待支付", refunded: "已退款", closed: "已关闭" } as Record<string, string>)[String(o.status)] ?? o.status}</span></div>
            <dl><div><dt>用户</dt><dd>#{o.user_id}</dd></div><div><dt>金额</dt><dd>¥{(Number(o.amount_cents) / 100).toFixed(2)}</dd></div><div><dt>渠道</dt><dd>{o.channel === "wechat" ? "微信支付" : o.channel === "alipay" ? "支付宝" : o.channel}</dd></div><div><dt>时间</dt><dd>{String(o.created_at).slice(0, 16)}</dd></div></dl>
            {canOperate && o.status === "paid" ? <details>
              <summary>登记已成功的原路退款</summary>
              <form className="ops-form" onSubmit={(event) => recordRefund(event, String(o.order_no))}>
                <p>请先在原支付渠道确认退款成功。登记后会撤销课程访问权限。</p>
                <label>退款凭证号 <input name="reference" required minLength={4} maxLength={96} /></label>
                <label className="ops-confirm"><input name="confirmed" type="checkbox" required />已在原支付渠道确认退款成功</label>
                <button type="submit" className="btn btn-ghost" disabled={Boolean(recording)}>确认登记</button>
              </form>
            </details> : o.refund_reference && <p>退款凭证：{o.refund_reference}</p>}
          </article>
        ))}
      </div>
      {/* Desktop table retained for wide screens. */}
      <table className="admin-table ops-order-table">
        <thead>
          <tr><th>订单号</th><th>用户</th><th>金额</th><th>状态</th><th>渠道</th><th>时间</th><th>退款登记</th></tr>
        </thead>
        <tbody>
          {data.items.map((o) => (
            <tr key={String(o.order_no)}>
              <td data-label="订单号">{o.order_no}</td>
              <td data-label="用户">#{o.user_id}</td>
              <td data-label="金额">¥{(Number(o.amount_cents) / 100).toFixed(2)}</td>
              <td data-label="状态">{({ paid: "已支付", pending: "待支付", refunded: "已退款", closed: "已关闭" } as Record<string, string>)[String(o.status)] ?? o.status}</td>
              <td data-label="渠道">{o.channel === "wechat" ? "微信支付" : o.channel === "alipay" ? "支付宝" : o.channel}</td>
              <td data-label="时间">{String(o.created_at).slice(0, 16)}</td>
              <td>{canOperate && o.status === "paid" ? <details>
                <summary>登记已成功的原路退款</summary>
                <form className="ops-form" onSubmit={(event) => recordRefund(event, String(o.order_no))}>
                  <p>请先在原支付渠道确认退款成功。登记后会撤销课程访问权限。</p>
                  <label>退款凭证号 <input name="reference" required minLength={4} maxLength={96} /></label>
                  <label className="ops-confirm"><input name="confirmed" type="checkbox" required />已在原支付渠道确认退款成功</label>
                  <button type="submit" className="btn btn-ghost" disabled={Boolean(recording)}>确认登记</button>
                </form>
              </details> : o.refund_reference}</td>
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
