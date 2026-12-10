"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  wsApi,
  VENDOR_LABEL,
  STATUS_LABEL,
  pricePerHour,
  fmtMinutes,
  formatCost,
  type WorkspacePlan,
  type WorkspaceItem,
} from "@/lib/workspace-api";
import { tokenStore } from "@/lib/client-api";
import "./workspaces.css";

export default function WorkspacesPage() {
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  const [plans, setPlans] = useState<WorkspacePlan[] | null>(null);
  const [mine, setMine] = useState<WorkspaceItem[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<number | null>(null);
  const [autoMsg, setAutoMsg] = useState("");
  const launchedRef = useRef(false);

  const load = useCallback(async () => {
    setError("");
    const token = tokenStore.get();
    setLoggedIn(Boolean(token));
    try {
      setPlans(await wsApi<WorkspacePlan[]>("/workspaces/plans"));
    } catch {
      setPlans([]);
    }
    if (!token) return;
    try {
      setMine(await wsApi<WorkspaceItem[]>("/workspaces/my", undefined, token));
    } catch (e) {
      setError(e instanceof Error ? e.message : "环境列表加载失败");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // 状态轮询（15s）+ 活动心跳（5min 节流）：
  // - queued→starting→running、扩容补位、闲置自动挂起都无需手动刷新；
  // - 心跳只在学员真实交互时上报，闲置自动挂起才能真正生效。
  useEffect(() => {
    const token = tokenStore.get();
    if (!token) return;
    let lastBeat = 0;
    const poll = setInterval(() => load(), 15000);
    const beat = () => {
      const now = Date.now();
      if (now - lastBeat < 5 * 60 * 1000) return;
      const running = mine.filter((w) => w.status === "running");
      if (!running.length) return;
      lastBeat = now;
      running.forEach((w) =>
        wsApi(`/workspaces/${w.id}/heartbeat`, { method: "POST" }, token).catch(() => {})
      );
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") beat();
    };
    window.addEventListener("click", beat);
    window.addEventListener("keydown", beat);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(poll);
      window.removeEventListener("click", beat);
      window.removeEventListener("keydown", beat);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [mine, load]);

  // auto-launch support: /workspaces?launch=<slug> (purchase-success handoff)
  useEffect(() => {
    if (launchedRef.current || loggedIn !== true || plans === null) return;
    const launch = new URLSearchParams(window.location.search).get("launch");
    if (!launch) return;
    const hasActive = mine.some(
      (w) =>
        w.course_slug === launch &&
        ["queued", "starting", "running", "paused"].includes(w.status)
    );
    const key = `ws_launch_${launch}`;
    if (hasActive || sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    launchedRef.current = true;
    setAutoMsg(`已为你自动启动「${launch}」的实战环境，马上就好…`);
    act(0, "start", launch);
  }, [loggedIn, plans, mine]);

  async function act(wsId: number, method: string, courseSlug?: string) {
    setBusy(wsId);
    setError("");
    const token = tokenStore.get();
    if (!token) {
      window.location.href = "/login?next=/workspaces";
      return;
    }
    try {
      if (method === "start") {
        const created = await wsApi<WorkspaceItem>(
          "/workspaces/start",
          { method: "POST", body: JSON.stringify({ course_slug: courseSlug }) },
          token
        );
        setMine((prev) => [created, ...prev.filter((w) => w.id !== created.id)]);
      } else {
        const updated = await wsApi<WorkspaceItem>(
          `/workspaces/${wsId}/${method}`,
          { method: "POST" },
          token
        );
        setMine((prev) => prev.map((w) => (w.id === wsId ? updated : w)));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "操作失败");
    } finally {
      setBusy(null);
    }
  }

  if (loggedIn === null) return <p className="empty-hint">加载中…</p>;

  return (
    <div className="container ws-hub" style={{ padding: "48px 24px" }}>
      <div className="ws-hub-head">
        <div>
          <h1 style={{ fontSize: 30, margin: "0 0 8px" }}>我的实战环境</h1>
          <p style={{ color: "var(--text-dim)", margin: 0 }}>
            浏览器打开 VS Code + 终端，课程代码与数据已预置。GPU 按分钟计费，额度用尽自动暂停；CPU 沙箱免费不限时。
            　<Link href="/workspaces/guide" style={{ color: "var(--accent)" }}>第一次使用？看 5 分钟指南 →</Link>
          </p>
        </div>
        <div className="ws-hub-summary">
          <div>
            <b>{mine.filter((w) => w.status === "running").length}</b>
            <span>运行中</span>
          </div>
          <div>
            <b>{mine.length}</b>
            <span>我的环境</span>
          </div>
        </div>
      </div>

      {error && <p className="form-error" role="alert">{error}</p>}
      {autoMsg && <p className="ws-auto-msg" role="status">{autoMsg}</p>}

      {loggedIn === false && (
        <div className="ws-login-prompt panel">
          <p>登录后即可一键启动课程实战环境：CPU 沙箱免费，GPU 额度随课附赠。</p>
          <Link className="btn btn-primary" href="/login?next=/workspaces">登录 / 注册</Link>
        </div>
      )}

      {mine.length > 0 && (
        <section className="ws-mine" id="mine">
          <h2>已创建的环境</h2>
          <div className="ws-mine-grid">
            {mine.map((w) => {
              const pct = w.granted_minutes > 0 ? Math.min(100, Math.round((w.used_minutes / w.granted_minutes) * 100)) : 0;
              return (
                <div className="ws-mine-card" key={w.id}>
                  <div className="ws-mine-top">
                    <div>
                      <h3>{w.title}</h3>
                      <span className="ws-mine-meta">
                        {VENDOR_LABEL[w.vendor] ?? w.vendor} · {w.flavor}
                      </span>
                    </div>
                    <span className={`ws-badge ws-${w.status}`}>
                      {w.status === "queued"
                        ? `排队中 · 第 ${w.queue_position} 位${w.queue_eta_minutes ? ` · 预计约 ${w.queue_eta_minutes} 分钟` : ""}`
                        : STATUS_LABEL[w.status] ?? w.status}
                    </span>
                  </div>

                  {w.status === "error" && w.last_error && (
                    <p className="ws-error" role="alert">{w.last_error}</p>
                  )}
                  {w.status === "paused" && w.granted_minutes > 0 && w.remaining_minutes <= 0 && (
                    <p className="ws-error" role="alert">
                      额度已用尽，环境已自动暂停。请联系课程管理员加购额度后再「恢复」。
                    </p>
                  )}
                  {w.status === "running" && (
                    <div className="ws-open-row">
                      <a className="ws-open-btn" href={w.access_url} target="_blank" rel="noreferrer">
                        打开环境 ↗
                      </a>
                      {w.access_token && (
                        <button
                          className="btn btn-ghost ws-copy-btn"
                          onClick={() => navigator.clipboard?.writeText(w.access_token ?? "")}
                          title="复制登录密码"
                        >
                          复制密码
                        </button>
                      )}
                    </div>
                  )}
                  {w.status === "running" && w.access_token && (
                    <p className="ws-token-hint">
                      首次打开需登录：密码 <code>{w.access_token}</code>
                    </p>
                  )}
                  {w.status === "queued" && (
                    <p className="ws-mine-note">资源占满自动排队，扩容后自动补位。</p>
                  )}

                  <div className="ws-quota-bar">
                    <div style={{ width: `${w.granted_minutes > 0 ? pct : Math.min(100, w.used_minutes)}%` }} />
                  </div>
                  <p className="ws-mine-quota">
                    {w.granted_minutes > 0
                      ? `额度 ${fmtMinutes(w.used_minutes)} / ${fmtMinutes(w.granted_minutes)} · 剩余 ${fmtMinutes(w.remaining_minutes)}`
                      : `已用 ${fmtMinutes(w.used_minutes)} · 免费 CPU`}
                    {" · "}花费 {formatCost(w.cost_cents)}
                  </p>

                  <div className="ws-mine-actions">
                    {w.status === "running" && (
                      <button className="btn btn-ghost" onClick={() => act(w.id, "pause")} disabled={busy === w.id}>挂起</button>
                    )}
                    {w.status === "paused" && (
                      <button className="btn btn-primary" onClick={() => act(w.id, "resume")} disabled={busy === w.id}>恢复</button>
                    )}
                    {["running", "paused", "queued", "error"].includes(w.status) && (
                      <button className="btn btn-ghost" onClick={() => act(w.id, "stop")} disabled={busy === w.id}>
                        {w.status === "queued" ? "取消排队" : "停止"}
                      </button>
                    )}
                    {["running", "paused", "stopped", "error"].includes(w.status) && (
                      <button className="btn btn-ghost" onClick={() => act(w.id, "reset")} disabled={busy === w.id}>重置</button>
                    )}
                    {w.status === "stopped" && (
                      <button className="btn btn-primary" onClick={() => act(w.id, "start", w.course_slug)} disabled={busy === w.id}>重新启动</button>
                    )}
                    <Link className="ws-course-link" href={`/courses/${w.course_slug}`}>课程页 →</Link>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="ws-catalog">
        <h2>按课程启动环境</h2>
        <p className="ws-catalog-sub">每门课预烘焙了对应镜像（代码 + 数据 + 模型权重），启动后即插即用。</p>
        <div className="ws-catalog-grid">
          {plans?.map((p) => {
            if (!p.flavor) return null;
            const active = mine.find((w) => w.course_slug === p.course_slug);
            const gpu = p.vendor !== "cpu";
            return (
              <div className="ws-catalog-card" key={p.course_slug}>
                <div className="ws-catalog-title">
                  <h3>{p.title}</h3>
                  <span className={`ws-chip ws-chip-${p.vendor}`}>{VENDOR_LABEL[p.vendor] ?? p.vendor}</span>
                </div>
                <p className="ws-catalog-flavor">{p.flavor_name}</p>
                <p className="ws-catalog-desc">{p.flavor_desc}</p>
                <div className="ws-catalog-facts">
                  <span>{pricePerHour(p.price_per_min_cents)}</span>
                  <span>{gpu ? `随课附赠 ${fmtMinutes(p.gpu_minutes)} 教学额度` : "免费不限时"}</span>
                </div>
                {active ? (
                  <div className="ws-catalog-active">
                    <span className={`ws-badge ws-${active.status}`}>{STATUS_LABEL[active.status] ?? active.status}</span>
                    <Link className="btn btn-ghost" href="/workspaces#mine">管理 →</Link>
                  </div>
                ) : (
                  <button
                    className="btn btn-primary"
                    disabled={busy !== null || !loggedIn}
                    onClick={() => act(0, "start", p.course_slug)}
                  >
                    {loggedIn ? "启动环境" : "登录后启动"}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
