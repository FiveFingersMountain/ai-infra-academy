"use client";

import { type FormEvent, useState } from "react";
import { adminApi } from "./admin-api";

export function PasswordSettings({ onChanged }: { onChanged: () => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const current_password = String(form.get("current_password") ?? "");
    const new_password = String(form.get("new_password") ?? "");
    if (new_password !== String(form.get("confirm_password") ?? "")) {
      setError("两次输入的新密码不一致");
      return;
    }
    setError("");
    setBusy(true);
    try {
      await adminApi("/admin/password", { method: "POST", body: JSON.stringify({ current_password, new_password }) });
      localStorage.removeItem("admin_token");
      onChanged();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "密码修改失败");
    } finally {
      setBusy(false);
    }
  }

  return <details className="ops-password-settings">
    <summary>修改密码</summary>
    <form className="ops-form" onSubmit={submit}>
      <label>当前密码<input name="current_password" type="password" autoComplete="current-password" required /></label>
      <label>新密码（至少 12 位）<input name="new_password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required /></label>
      <label>再次输入新密码<input name="confirm_password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required /></label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="btn btn-ghost" type="submit" disabled={busy}>{busy ? "保存中…" : "更新密码"}</button>
    </form>
  </details>;
}
