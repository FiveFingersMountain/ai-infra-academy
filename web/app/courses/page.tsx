import Link from "next/link";
import { Suspense } from "react";
import { formatPrice, listCourses } from "@/lib/api";

export const metadata = {
  title: "全部课程",
  description: "AI Agent、RAG、大模型基础设施实战课程目录，第一章免费试听。",
};

const DIFFICULTY_LABELS: Record<string, string> = {
  beginner: "入门",
  intermediate: "进阶",
  advanced: "高级",
};

export default function CoursesPage() {
  return (
    <div className="container" style={{ padding: "48px 24px" }}>
      <h1 style={{ fontSize: 34, letterSpacing: "-0.5px" }}>全部课程</h1>
      <p style={{ color: "var(--text-dim)", margin: "12px 0 36px" }}>
        每门课第一章免费试听。一次买断，永久回看，源码随课程更新。
      </p>
      <Suspense fallback={<p className="empty-hint">加载中…</p>}>
        <CourseList />
      </Suspense>
    </div>
  );
}

async function CourseList() {
  const courses = await listCourses();
  if (courses && courses.length > 0) {
    return (
      <div className="course-grid">
        {courses.map((course) => (
          <Link key={course.id} href={`/courses/${course.slug}`} className="course-card">
            <div className="course-cover" />
            <div className="course-body">
              <h3>{course.title}</h3>
              <p>{course.subtitle}</p>
              <div className="course-meta">
                <span className="price">{formatPrice(course.price_cents)}</span>
                <span className="difficulty">
                  {DIFFICULTY_LABELS[course.difficulty] ?? course.difficulty}
                </span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    );
  }
  return <p className="empty-hint">课程陆续上架中，敬请期待。</p>;
}
