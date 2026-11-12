"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

export default function AdminLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function login() {
    setError("");
    const res = await fetch(`${API_BASE}/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    if (!res.ok) {
      setError("用户名或密码错误");
      return;
    }
    const body = await res.json();
    window.localStorage.setItem("admin_token", body.access_token);
    router.push("/admin");
  }

  return (
    <div className="container" style={{ maxWidth: 420, paddingTop: 120 }}>
      <div className="login-card">
        <h1 style={{ fontSize: 24, marginBottom: 24 }}>管理后台</h1>
        <label className="field">
          <span>用户名</span>
          <input value={username} onChange={(e) => setUsername(e.target.value)} />
        </label>
        <label className="field">
          <span>密码</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && login()}
          />
        </label>
        {error && <p className="form-error">{error}</p>}
        <button className="btn btn-primary" style={{ width: "100%" }} onClick={login}>
          登录
        </button>
        <p style={{ fontSize: 12.5, color: "var(--text-dim)", marginTop: 14 }}>
          首次部署：调用 POST /admin/bootstrap 生成 owner 初始密码（仅一次）。
        </p>
      </div>
    </div>
  );
}
