import source from "@/content/academy.json";

// Presentation names only: content IDs, course slugs and entitlements stay stable.
export const courseNames: Record<string, string> = {
  fieldguide: "AI 工程图解手册", rag: "RAG 知识库实战", u2: "AI 工程入门",
  p1: "大模型推理加速", p3: "GPU 与昇腾实战", u3: "AI 项目实战",
  p2: "大模型服务上线", u4: "AI 性能研究", p4: "大模型训练实战",
  g1: "AI 方向怎么选", g2: "动手做第一个 AI 项目", u1: "找到你的 AI 学习路线",
  b1: "企业 AI 实战培训",
};
const titles = new Map(source.courses.map(c => [c.title, courseNames[c.sku] ?? c.title]));
const slugs = new Map(source.courses.map(c => [c.slug, courseNames[c.sku] ?? c.title]));
export function presentCourseData<T>(value: T): T {
  if (Array.isArray(value)) return value.map(presentCourseData) as T;
  if (!value || typeof value !== "object") return value;
  const item = value as Record<string, unknown>;
  return Object.fromEntries(Object.entries(item).map(([key, v]) => {
    if ((key === "title" || key === "course_title") && typeof v === "string") {
      return [key, (key === "title" && typeof (item.slug ?? item.course_slug) === "string" ? slugs.get((item.slug ?? item.course_slug) as string) : undefined) ?? titles.get(v) ?? v];
    }
    return [key, presentCourseData(v)];
  })) as T;
}
