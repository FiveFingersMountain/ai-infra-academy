"use client";

import { browserApiUrl, browserRoute, currentAppRoute } from "@/lib/browser-api";

export function adminLoginHref(next = currentAppRoute()) {
    return `/admin/login?next=${encodeURIComponent(next)}`;
}

export function safeAdminReturn(value: string | null) {
    return value && /^\/admin(?:\?[^\\\r\n]*)?$/.test(value) ? value : "/admin";
}

export async function adminApi<T = unknown>(path: string, init?: RequestInit): Promise<T> {
    const token = localStorage.getItem("admin_token");
    const headers = new Headers(init?.headers);
    if (init?.body) headers.set("Content-Type", "application/json");
    if (token) headers.set("Authorization", `Bearer ${token}`);
    const response = await fetch(browserApiUrl(path), { ...init, headers, cache: "no-store" });
    if (response.status === 401) {
        localStorage.removeItem("admin_token");
        window.location.replace(browserRoute(adminLoginHref()));
        throw new Error("请重新登录运营后台");
    }
    if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(typeof body.detail === "string" ? body.detail : `请求失败（${response.status}）`);
    }
    return response.json() as Promise<T>;
}
