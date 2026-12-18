"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import { api, tokenStore } from "@/lib/client-api";
import { legacyCampSupportHref, supportHref } from "@/lib/support";

export default function LoginPage() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [resendAt, setResendAt] = useState(0);

  async function sendCode() {
    setError("");
    if (!/^1[3-9]\d{9}$/.test(phone)) {
      setError("请输入正确的手机号");
      return;
    }
    if (Date.now() < resendAt) {
      setError("验证码已发送，请稍后重试");
      return;
    }
    setSending(true);
    try {
      const res = await api<{ sent: boolean; debug_code?: string }>("/auth/sms-code", {
      method: "POST",
      body: JSON.stringify({ phone }),
    });
    setSent(true);
    setResendAt(Date.now() + 60000);
    if (res.debug_code) setCode(res.debug_code); // dev convenience
    } catch (e) {
      setError(e instanceof Error ? e.message : "验证码发送失败");
    } finally {
      setSending(false);
    }
  }

  async function login() {
    setBusy(true);
    setError("");
    try {
      const res = await api<{ access_token: string }>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ phone, code }),
      });
      tokenStore.set(res.access_token);
      const next = new URLSearchParams(window.location.search).get("next");
      const legacySlug = next?.match(/^\/?checkout\/([a-z-]+)\/?$/)?.[1];
      const consultation = legacySlug && legacyCampSupportHref(legacySlug);
      const appRoute = next && next.startsWith("/") && !next.startsWith("//") && !next.includes("\\") ? next : "/learn";
      router.push(consultation || appRoute);
    } catch (e) {
      setError(e instanceof Error ? e.message : "登录失败");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container" style={{ maxWidth: 420, padding: "80px 24px" }}>
      <div className="login-card">
        <h1 style={{ fontSize: 26, marginBottom: 4 }}>登录 / 注册</h1>
        <p style={{ color: "var(--text-dim)", fontSize: 14, marginBottom: 28 }}>
          首次登录自动注册，试听课永久免费。
        </p>
        <label className="field">
          <span>手机号</span>
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="13800000000"
            inputMode="numeric"
          />
        </label>
        <label className="field">
          <span>验证码</span>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="6 位验证码"
              inputMode="numeric"
            />
            <button className="btn btn-ghost" onClick={sendCode} disabled={sending || busy}>
              {sending ? "发送中…" : sent ? "重新发送" : "获取验证码"}
            </button>
          </div>
        </label>
        {error && <p className="form-error">{error}</p>}
        <button className="btn btn-primary" style={{ width: "100%" }} onClick={login} disabled={busy}>
          {busy ? "登录中…" : "登录"}
        </button>
        <Link className="hb-text-link" href={supportHref("account")}>遇到登录问题？提交工单 →</Link>
      </div>
    </div>
  );
}
