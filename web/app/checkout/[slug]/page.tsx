import { programs } from "@/lib/academy";
import { standardCourses } from "@/lib/course-standard";
import { lesson as referenceLesson } from "@/lib/trustworthy-lesson";
import CheckoutClient from "./checkout-client";

// 静态导出要求动态路由声明全部合法 slug：
// 站内课程（academy.json 程序）+ 标准课程目录 + 可信压测实训课，
// 以及 WorkBuddy 实战营报名入口（camp-personal / camp-team，登录回跳 target）。
export function generateStaticParams() {
  const slugs = new Set<string>();
  for (const p of programs) slugs.add(p.slug);
  for (const c of standardCourses) slugs.add(c.slug);
  slugs.add(referenceLesson.courseSlug);
  slugs.add("camp-personal");
  slugs.add("camp-team");
  return [...slugs].map((slug) => ({ slug }));
}

export default function CheckoutPage() {
  return <CheckoutClient />;
}
