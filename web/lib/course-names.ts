import source from "@/content/academy.json";
import names from "@/content/course-names.json";

// Presentation names only: content IDs, course slugs and entitlements stay stable.
export const courseNames: Record<string, string> = names;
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
