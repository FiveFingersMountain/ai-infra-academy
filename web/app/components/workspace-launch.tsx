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
import "./workspace-launch.css";

interface Props {
  slug: string;
  /** compact rendering for the learner hub grid */
  compact?: boolean;
}

export function WorkspaceLaunchSection({ slug, compact }: Props) {
  const [plan, setPlan] = useState<WorkspacePlan | null>(null);
  const [ws, setWs] = useState<WorkspaceItem | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  const wsRef = useRef<WorkspaceItem | null>(null);
  useEffect(() => {
    wsRef.current = ws;
  }, [ws]);

  const load = useCallback(async () => {
    try {
      const p = await wsApi<WorkspacePlan>(`/workspaces/plans/${encodeURIComponent(slug)}`);
      setPlan(p);
    } catch {
      setPlan(null);
      setError("实战环境暂不可用，请稍后重试");
      return;
    }
    const token = tokenStore.get();
    setLoggedIn(Boolean(token));
    if (!token) return;
    try {
      const list = await wsApi<WorkspaceItem[]>("/workspaces/my", undefined, token);
      setWs(list.find((w) => w.course_slug === slug) ?? null);
    } catch {
      setError("环境状态加载失败，请稍后重试");
    }
  }, [slug]);

  useEffect(() => {
    load();
  }, [load]);

  // 状态轮询（15s）+ 活动心跳（5min 节流）：
  // - 排队/启动中/扩容补位等状态变化无需手动刷新；
  // - 心跳只在学员真实交互时上报，闲置自动挂起才能真正生效。
  useEffect(() => {
    const token = tokenStore.get();
    if (!token) return;
    let alive = true;
    let lastBeat = 0;
    const refresh = async () => {
      try {
        const list = await wsApi<WorkspaceItem[]>("/workspaces/my", undefined, token);
        if (!alive) return;
        setWs(list.find((w) => w.course_slug === slug) ?? null);
        setError("");
      } catch {
        // 轮询失败静默保留旧状态，下个周期自动重试
      }
    };
    const beat = () => {
      const now = Date.now();
      if (now - lastBeat < 5 * 60 * 1000) return;
      const cur = wsRef.current;
      if (!cur || cur.status !== "running") return;
      lastBeat = now;
      wsApi(`/workspaces/${cur.id}/heartbeat`, { method: "POST" }, token).catch(() => {});
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") beat();
    };
    refresh();
    const poll = setInterval(refresh, 15000);
    window.addEventListener("click", beat);
    window.addEventListener("keydown", beat);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      clearInterval(poll);
      window.removeEventListener("click", beat);
      window.removeEventListener("keydown", beat);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [slug]);

  async function act(method: "start" | "pause" | "resume" | "stop" | "reset") {
    setBusy(true);
    setError("");
    try {
      const token = tokenStore.get();
      if (!token) {
        window.location.href = `/login?next=${encodeURIComponent(
          `/courses/${slug}`
        )}`;
        return;
      }
      if (method === "start") {
        const created = await wsApi<WorkspaceItem>(
          "/workspaces/start",
          { method: "POST", body: JSON.stringify({ course_slug: slug }) },
          token
        );
        setWs(created);
      } else if (ws) {
        const updated = await wsApi<WorkspaceItem>(
          `/workspaces/${ws.id}/${method}`,
          { method: "POST" },
          token
        );
        setWs(updated);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "操作失败");
    } finally {
      setBusy(false);
    }
  }

  if (!plan) {
    return error ? (
      <section className="ws-section container" style={{ maxWidth: 850 }}>
        <p className="ws-error" role="alert">{error}</p>
      </section>
    ) : null;
  }

  const gpu = plan.vendor !== "cpu";

  return (
    <section className="ws-section container" style={{ maxWidth: 850 }}>
      <div className="ws-card">
        <div className="ws-head">
          <div>
            <p className="ws-eyebrow">CLOUD SANDBOX · 实战环境</p>
            <h2>点一下，环境就绪。</h2>
            <p className="ws-sub">
              浏览器里打开 VS Code + 终端，课程代码与数据已预置。关掉 15 分钟自动挂起；GPU 按分钟计费，教学额度用尽自动暂停。
              <Link href="/workspaces/guide" style={{ color: "#9cbcff", marginLeft: 6 }}>第一次使用？看指南 →</Link>
            </p>
          </div>
          <div className="ws-facts">
            <div>
              <b>{plan.flavor_name}</b>
              <span>{VENDOR_LABEL[plan.vendor] ?? plan.vendor}{gpu ? " · 按分钟计费" : " · 免费"}</span>
            </div>
            <div>
              <b>{pricePerHour(plan.price_per_min_cents)}</b>
              <span>{gpu ? `随课附赠 ${fmtMinutes(plan.gpu_minutes)}教学额度` : "CPU 沙箱不额外计费"}</span>
            </div>
          </div>
        </div>

        {error && <p className="ws-error" role="alert">{error}</p>}

        <div className="ws-body">
          {loggedIn === false ? (
            <div className="ws-empty">
              <p>登录后即可一键启动本课实战环境（CPU 免费，GPU 额度随课附赠）。</p>
              <Link className="btn btn-primary" href={`/login?next=${encodeURIComponent(`/courses/${slug}`)}`}>
                登录后启动环境
              </Link>
            </div>
          ) : !ws ? (
            <div className="ws-empty">
              <p>
                {gpu
                  ? `随课附赠 ${fmtMinutes(plan.gpu_minutes)}教学 GPU 额度（${plan.flavor_name}，教学沙箱，按分钟计费），用完可联系管理员加购。`
                  : "本课提供免费 CPU 沙箱，适合工程底座与 RAG 阅读实验。"}
              </p>
              <button className="btn btn-primary" onClick={() => act("start")} disabled={busy}>
                {busy ? "正在启动…" : "启动实战环境"}
              </button>
            </div>
          ) : (
            <WorkspaceStatus ws={ws} busy={busy} onAct={act} />
          )}
        </div>
      </div>
    </section>
  );
}

function WorkspaceStatus({
  ws,
  busy,
  onAct,
}: {
  ws: WorkspaceItem;
  busy: boolean;
  onAct: (m: "start" | "pause" | "resume" | "stop" | "reset") => void;
}) {
  const running = ws.status === "running";
  const queued = ws.status === "queued";
  const paused = ws.status === "paused";
  const stopped = ws.status === "stopped";
  const error = ws.status === "error";

  const quotaPct =
    ws.granted_minutes > 0
      ? Math.min(100, Math.round((ws.used_minutes / ws.granted_minutes) * 100))
      : 0;

  return (
    <div className="ws-active">
      <div className="ws-status-row">
        <span className={`ws-badge ws-${ws.status}`}>
          {queued
            ? `${STATUS_LABEL[ws.status]} · 第 ${ws.queue_position} 位${ws.queue_eta_minutes ? ` · 预计约 ${ws.queue_eta_minutes} 分钟` : ""}`
            : STATUS_LABEL[ws.status] ?? ws.status}
        </span>
        {running && (
          <>
            <a className="btn btn-primary ws-open" href={ws.access_url} target="_blank" rel="noreferrer">
              打开环境 ↗
            </a>
            {ws.access_token && (
              <button
                className="btn btn-ghost"
                onClick={() => navigator.clipboard?.writeText(ws.access_token ?? "")}
                title="复制登录密码"
              >
                复制密码
              </button>
            )}
          </>
        )}
        {queued && <span className="ws-tip">资源占满时自动排队，管理员扩容后自动补位，无需重试。</span>}
      </div>

      {running && ws.access_token && (
        <p className="ws-token-hint">首次打开需登录：密码 <code>{ws.access_token}</code></p>
      )}

      {ws.last_error && error && <p className="ws-error" role="alert">{ws.last_error}</p>}
      {paused && ws.granted_minutes > 0 && ws.remaining_minutes <= 0 && (
        <p className="ws-error" role="alert">
          额度已用尽，环境已自动暂停。请联系课程管理员加购额度后再「恢复」。
        </p>
      )}

      <div className="ws-quota">
        <div className="ws-quota-head">
          <span>额度使用</span>
          <span>
            {ws.granted_minutes > 0
              ? `${fmtMinutes(ws.used_minutes)} / ${fmtMinutes(ws.granted_minutes)}（剩余 ${fmtMinutes(ws.remaining_minutes)}）`
              : `已用 ${fmtMinutes(ws.used_minutes)} · 免费 CPU 不限时`}
          </span>
        </div>
        <div className="ws-quota-bar">
          <div style={{ width: `${ws.granted_minutes > 0 ? quotaPct : Math.min(100, ws.used_minutes)}%` }} />
        </div>
        <p className="ws-quota-note">
          累计 GPU 花费 {formatCost(ws.cost_cents)}；额度用尽自动暂停，可在后台申请加购。
        </p>
      </div>

      <div className="ws-actions">
        {running && (
          <button className="btn btn-ghost" onClick={() => onAct("pause")} disabled={busy}>挂起</button>
        )}
        {paused && (
          <button className="btn btn-primary" onClick={() => onAct("resume")} disabled={busy}>恢复</button>
        )}
        {(running || paused || queued || error) && (
          <button className="btn btn-ghost" onClick={() => onAct("stop")} disabled={busy}>
            {queued ? "取消排队" : "停止"}
          </button>
        )}
        {(running || paused || stopped || error) && (
          <button className="btn btn-ghost" onClick={() => onAct("reset")} disabled={busy}>
            重置到本节初始状态
          </button>
        )}
        {stopped && !error && (
          <button className="btn btn-primary" onClick={() => onAct("start")} disabled={busy}>
            重新启动
          </button>
        )}
        {error && (
          <button className="btn btn-primary" onClick={() => onAct("reset")} disabled={busy}>
            重置并重试
          </button>
        )}
      </div>
    </div>
  );
}
