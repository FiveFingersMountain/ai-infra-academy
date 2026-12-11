import { programs } from "@/lib/academy";
import { standardCourses } from "@/lib/course-standard";
import { lesson as referenceLesson } from "@/lib/trustworthy-lesson";
import LearnPlayer from "./learn-player";

// 静态导出要求动态路由声明全部合法 slug：
// 站内课程（academy.json 程序）+ 标准课程目录 + 可信压测实训课。
export function generateStaticParams() {
  const slugs = new Set<string>();
  for (const p of programs) slugs.add(p.slug);
  for (const c of standardCourses) slugs.add(c.slug);
  slugs.add(referenceLesson.courseSlug);
  return [...slugs].map((slug) => ({ slug }));
}

export default function LearnCoursePage() {
  return <LearnPlayer />;
}
