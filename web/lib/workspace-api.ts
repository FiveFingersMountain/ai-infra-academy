"use client";
import {presentCourseData} from "./course-names";

// Shared API client + types for the workspace environment platform.

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

export interface WorkspacePlan {
  course_slug: string;
  title: string;
  flavor: string;
  vendor: string; // cpu | nvidia | ascend
  flavor_name: string;
  flavor_desc: string;
  price_per_min_cents: number;
  gpu_minutes: number;
  image: string;
  ascend_alt: string | null;
}

export interface WorkspaceItem {
  id: number;
  course_slug: string;
  title: string;
  flavor: string;
  vendor: string;
  image: string;
  status: string;
  queue_position: number | null;
  queue_eta_minutes: number | null;
  access_url: string;
  access_token: string;
  region: string;
  gpu_minutes: number;
  granted_minutes: number;
  used_minutes: number;
  remaining_minutes: number;
  cost_cents: number;
  last_error: string;
  started_at: string | null;
  created_at: string;
  user_id?: number;
  provider?: string;
  instance_id?: string;
}

export async function wsApi<T = unknown>(
  path: string,
  init?: RequestInit,
  token?: string | null
): Promise<T> {
  const auth = token !== undefined ? token : null;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (auth) headers.Authorization = `Bearer ${auth}`;
  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const detail =
      typeof body.detail === "string"
        ? body.detail
        : `请求失败（${res.status}），请检查后重试`;
    throw new Error(detail);
  }
  return presentCourseData(await res.json()) as T;
}

export const VENDOR_LABEL: Record<string, string> = {
  cpu: "CPU",
  nvidia: "NVIDIA",
  ascend: "昇腾",
};

export const STATUS_LABEL: Record<string, string> = {
  queued: "排队中",
  starting: "启动中",
  running: "运行中",
  paused: "已挂起",
  stopped: "已停止",
  error: "启动失败",
  recycled: "已回收",
};

export function pricePerHour(pricePerMinCents: number): string {
  if (pricePerMinCents <= 0) return "免费";
  const yuanPerHour = (pricePerMinCents * 60) / 100;
  return `≈¥${yuanPerHour.toFixed(1)}/时`;
}

export function fmtMinutes(minutes: number): string {
  if (minutes <= 0) return "0";
  if (minutes < 60) return `${minutes} 分钟`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h}h${m}m` : `${h} 小时`;
}

export function formatCost(cents: number): string {
  return `¥${(cents / 100).toFixed(2)}`;
}
