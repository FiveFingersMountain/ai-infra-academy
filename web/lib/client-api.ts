"use client";

// Browser-side API client (learner app): attaches JWT, stores session.

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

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
  if (res.status === 401) {
    tokenStore.clear();
    window.location.href = "/login";
    throw new Error("unauthorized");
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail ?? `request failed: ${res.status}`);
  }
  return res.json();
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
  play_url: string;
  resume_position_s: number;
}
