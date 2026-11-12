import Link from "next/link";
import { Suspense } from "react";
import { formatPrice, listCourses, type CourseCard } from "@/lib/api";

export const metadata = {
  title: "全部课程",
  description: "AI Infra 分层课程体系：高考先修、大学就业、在职进阶三条路径，11 门 SKU + 实战课。",
};

const DIFFICULTY_LABELS: Record<string, string> = {
  beginner: "入门",
  intermediate: "进阶",
  advanced: "高级",
};

// product-line grouping, mirrors CURRICULUM.md section 3.1
const LINES: {
  key: string;
  label: string;
  tagline: string;
  order: string[]; // slug order within the line (curriculum progression)
}[] = [
  {
    key: "g",
    label: "g 线 · 高考先修",
    tagline: "卖选择权与先发优势：开学前把底座打牢，四年路线不踩坑。",
    order: ["g1-major-map", "g2-prep-camp"],
  },
  {
    key: "u",
    label: "u 线 · 大学就业",
    tagline: "免费测评 → 底座 → 实战作品集 → 方向 capstone，可实习的作品集是硬通货。",
    order: ["u1-job-map", "u2-foundation-camp", "u3-employment-camp", "u4-advanced-track"],
  },
  {
    key: "p",
    label: "p 线 · 在职进阶",
    tagline: "单点专题 → 系统班 → 高端训练营，按可量化的结果付费。",
    order: ["p1-inference-specialty", "p2-inference-system", "p3-platform-system", "p4-training-rl-infra"],
  },
  {
    key: "x",
    label: "实战单课",
    tagline: "独立实战课，适合按主题补强：RAG 全链路从原型到生产。",
    order: ["rag-production", "agent-rag-101"],
  },
];

export default function CoursesPage() {
  return (
    <div className="container" style={{ padding: "48px 24px" }}>
      <h1 style={{ fontSize: 34, letterSpacing: "-0.5px" }}>课程体系</h1>
      <p style={{ color: "var(--text-dim)", margin: "12px 0 36px" }}>
        一棵能力树（L0 底座 → L1 通识 → L2 方向 → L3 作品），按人群剪成三条路径。
        每门课第一章免费试听，报名前建议先做{" "}
        <Link href="/assessment" className="see-all">10 分钟免费测评</Link>。
      </p>
      <Suspense fallback={<p className="empty-hint">加载中…</p>}>
        <CourseList />
      </Suspense>
    </div>
  );
}

async function CourseList() {
  const courses = await listCourses();
  if (!courses || courses.length === 0) {
    return <p className="empty-hint">课程陆续上架中，敬请期待。</p>;
  }
  const bySlug = new Map(courses.map((c) => [c.slug, c]));
  const grouped = new Set(courses.map((c) => c.slug));

  return (
    <>
      {LINES.map((line) => {
        const items = line.order
          .map((slug) => bySlug.get(slug))
          .filter((c): c is CourseCard => Boolean(c));
        // anything not in a known line ordering goes to the self-paced bucket
        const extras = line.key === "x"
          ? courses.filter((c) => grouped.has(c.slug) && !line.order.includes(c.slug))
          : [];
        const all = [...items, ...extras];
        if (!all.length) return null;
        return (
          <section key={line.key} style={{ marginBottom: 48 }}>
            <h2 style={{ fontSize: 22, marginBottom: 4 }}>
              {line.label}
              <span style={{ color: "var(--text-dim)", fontSize: 13, fontWeight: 400, marginLeft: 12 }}>
                {all.length} 门课
              </span>
            </h2>
            <p style={{ color: "var(--text-dim)", fontSize: 13.5, margin: "0 0 18px" }}>{line.tagline}</p>
            <div className="course-grid">
              {all.map((course) => (
                <CourseItem key={course.id} course={course} />
              ))}
            </div>
          </section>
        );
      })}
    </>
  );
}

function CourseItem({ course }: { course: CourseCard }) {
  const isFree = course.price_cents === 0;
  return (
    <Link href={`/courses/${course.slug}`} className="course-card">
      <div className="course-cover" />
      <div className="course-body">
        <h3>
          {course.title}
          {isFree && <span className="badge-free" style={{ marginLeft: 8 }}>免费</span>}
        </h3>
        <p>{course.subtitle}</p>
        <div className="course-meta">
          <span className="price">{formatPrice(course.price_cents)}{!isFree && " 起"}</span>
          <span className="difficulty">
            {DIFFICULTY_LABELS[course.difficulty] ?? course.difficulty}
          </span>
        </div>
      </div>
    </Link>
  );
}
