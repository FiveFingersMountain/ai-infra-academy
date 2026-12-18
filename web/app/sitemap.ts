import type { MetadataRoute } from "next";
import { guidedPractices, practiceHref } from "@/lib/learning-paths";
import { intermediateCourses } from "@/lib/intermediate-courses";

export const revalidate = 86400;

/**
 * 动态生成 sitemap.xml：站点域名来自构建时环境变量
 *   SITE_URL（如 https://academy.yourdomain.com）
 * 未配置时默认占位域名，保证本地/未上线构建不报错。
 * 上线后只需在 .env / 构建参数里设置 SITE_URL，无需改代码。
 */
export function siteUrl(): string {
  const raw =
    process.env.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || "https://academy.example.com";
  return raw.replace(/\/+$/, "");
}

// 站点部署在 GitHub Pages 的 /academy 子路径（与淘淘作业辅导共仓库），
// sitemap/robots 里的 URL 需要带上 basePath，否则搜索引擎会爬到 404。
export function siteBaseUrl(): string {
  const base = process.env.NEXT_PUBLIC_BASE_PATH || "";
  return `${siteUrl()}${base}`.replace(/\/+$/, "");
}

type Row = [string, "weekly" | "monthly" | "yearly", number];

const STATIC: Row[] = [
  ["/", "weekly", 1.0],
  ["/courses", "weekly", 0.9],
  ["/course-materials", "monthly", 0.65],
  ["/curriculum", "weekly", 0.9],
  ["/methodology", "monthly", 0.8],
  ["/fieldguide", "monthly", 0.8],
  ["/workbuddy", "weekly", 0.9],
  ["/workbuddy-camp", "weekly", 0.85],
  ["/teams", "monthly", 0.85],
  ["/support", "monthly", 0.65],
  ["/content-creator-camp", "weekly", 0.9],
  ["/data-decision-camp", "weekly", 0.9],
  ["/code-starter-camp", "weekly", 0.9],
  ["/personal-brand-camp", "weekly", 0.9],
  ["/assessment", "monthly", 0.7],
  ["/blog", "weekly", 0.7],
  ["/about", "yearly", 0.4],
  ["/projects", "weekly", 0.7],
  ["/practice", "weekly", 0.8],
  ["/purchase-guide", "yearly", 0.5],
  ["/rag-quiz", "monthly", 0.6],
  ["/workspaces", "weekly", 0.6],
  ["/workspaces/guide", "monthly", 0.5],
];

const COURSES = [
  "rag-production",
  "u1-job-map",
  "g1-major-map",
  "g2-prep-camp",
  "u2-foundation-camp",
  "u3-employment-camp",
  "u4-advanced-track",
  "p1-inference-specialty",
  "p2-inference-system",
  "p3-platform-system",
  "p4-training-rl-infra",
  "b1-enterprise",
  "ai-infra-fieldguide",
];

const CODE_PAGES = [
  "rag-production",
  "u2-foundation-camp",
  "p1-inference-specialty",
  "p2-inference-system",
  "p3-platform-system",
  "p4-training-rl-infra",
];

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteBaseUrl();
  const rows: Row[] = [
    ...STATIC,
    ...intermediateCourses.flatMap((course): Row[] => [
      [`/${course.slug}`, "weekly", 0.85],
      ...course.lessons.map((lesson): Row => [lesson.route, "monthly", 0.7]),
    ]),
    ...guidedPractices.map((practice) => [practiceHref(practice.slug), "monthly", 0.7] as Row),
    ...COURSES.map((slug) => [`/courses/${slug}`, "weekly", 0.9] as Row),
    ...COURSES.map((slug) => [`/courses/${slug}/practice`, "weekly", 0.8] as Row),
    ...CODE_PAGES.map((slug) => [`/courses/${slug}/code`, "weekly", 0.6] as Row),
  ];
  return rows.map(([path, changeFrequency, priority]) => ({
    url: `${base}${path}`,
    changeFrequency,
    priority,
  }));
}
