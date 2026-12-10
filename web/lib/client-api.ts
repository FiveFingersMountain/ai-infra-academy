"use client";
import {presentCourseData} from "./course-names";

// Browser-side API client (learner app): attaches JWT, stores session.

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

export async function localCoursePreviewEnabled(): Promise<boolean> {
  try {
    const response=await fetch(`${API_BASE}/learning/local-preview/status`,{cache:"no-store"});
    return response.ok && (await response.json()).enabled===true;
  } catch {return false;}
}

export const tokenStore = {
  get(): string | null {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem("token");
  },
  set(token: string) {
    window.localStorage.setItem("token", token);
  },
  clear() {
    window.localStorage.removeItem("token");
  },
};

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const token = tokenStore.get();
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  });
  if (res.status === 401 && !path.startsWith("/auth/")) {
    tokenStore.clear();
    const next = window.location.pathname + window.location.search;
    window.location.href = `/login?next=${encodeURIComponent(next)}`;
    throw new Error("unauthorized");
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const detail = typeof body.detail === "string" ? body.detail : `请求失败（${res.status}），请检查输入后重试`;
    throw new Error(detail);
  }
  return presentCourseData(await res.json());
}

export interface MyCourse {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  cover_url: string;
  total_lessons: number;
  completed_lessons: number;
}

export interface PlayInfo {
  lesson_id: number;
  title: string;
  video_file_id: string;
  content_md: string;
  doc_url: string;
  code_repo_url: string;
  play_url: string;
  resume_position_s: number;
}
