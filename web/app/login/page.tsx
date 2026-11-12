"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, tokenStore } from "@/lib/client-api";

export default function LoginPage() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function sendCode() {
    setError("");
    if (!/^1[3-9]\d{9}$/.test(phone)) {
      setError("请输入正确的手机号");
      return;
    }
    const res = await api<{ sent: boolean; debug_code?: string }>("/auth/sms-code", {
      method: "POST",
      body: JSON.stringify({ phone }),
    });
    setSent(true);
    if (res.debug_code) setCode(res.debug_code); // dev convenience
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
      router.push("/learn");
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
            <button className="btn btn-ghost" onClick={sendCode} disabled={sent && !code}>
              {sent ? "已发送" : "获取验证码"}
            </button>
          </div>
        </label>
        {error && <p className="form-error">{error}</p>}
        <button className="btn btn-primary" style={{ width: "100%" }} onClick={login} disabled={busy}>
          {busy ? "登录中…" : "登录"}
        </button>
      </div>
    </div>
  );
}
