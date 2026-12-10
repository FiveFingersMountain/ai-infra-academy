// Server-side API client for SSR pages.
import {presentCourseData} from "./course-names";

const API_BASE = process.env.API_BASE_URL ?? "http://localhost:8000";

export interface CourseCard {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  cover_url: string;
  price_cents: number;
  difficulty: string;
  tags: string[];
  line: string;
}

export interface CourseDetail extends CourseCard {
  description: string;
  chapters: {
    id: number;
    title: string;
    sort: number;
    lessons: {
      id: number;
      db_lesson_id?: number | null;
      title: string;
      duration_s: number;
      doc_url: string;
      code_repo_url: string;
      is_free_preview: boolean;
      has_video: boolean;
      has_content: boolean;
    }[];
  }[];
}

async function fetchApi<T>(path: string, revalidate = 300): Promise<T | null> {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      next: { revalidate },
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) return null;
    return presentCourseData((await res.json()) as T);
  } catch {
    // API down during web-only dev: render gracefully
    return null;
  }
}

export function listCourses(): Promise<CourseCard[] | null> {
  return fetchApi<CourseCard[]>("/courses");
}

export function getCourse(slug: string): Promise<CourseDetail | null> {
  return fetchApi<CourseDetail>(`/courses/${slug}`);
}

export function formatPrice(cents: number): string {
  return cents === 0 ? "免费" : `¥${(cents / 100).toFixed(0)}`;
}
