"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { browserApiUrl } from "@/lib/browser-api";
import { safeAdminReturn } from "../admin-api";

export default function AdminLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [passwordChanged, setPasswordChanged] = useState(false);

  useEffect(() => {
    setPasswordChanged(new URLSearchParams(window.location.search).get("password") === "changed");
  }, []);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError("");
    setBusy(true);
    try {
      const res = await fetch(browserApiUrl("/admin/login"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (!res.ok) {
        setError(res.status === 401 ? "用户名或密码错误" : "运营服务暂不可用");
        return;
      }
      const body = await res.json();
      window.localStorage.setItem("admin_token", body.access_token);
      const next = new URLSearchParams(window.location.search).get("next");
      router.replace(safeAdminReturn(next));
    } catch (exception) {
      setError(exception instanceof Error ? exception.message : "运营服务暂不可用");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ops-login">
      <form className="login-card ops-form" onSubmit={login}>
        <h1>登录 HoBel 运营后台</h1>
        {passwordChanged && <p role="status">密码已更新，请使用新密码登录。</p>}
        <label className="field">
          <span>用户名</span>
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required />
        </label>
        <label className="field">
          <span>密码</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? "正在登录…" : "登录"}
        </button>
      </form>
    </div>
  );
}
