import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import { formatPrice, getCourse } from "@/lib/api";
import { findProgram, programs } from "@/lib/academy";
import { standardCourses } from "@/lib/course-standard";
import { lesson as referenceLesson } from "@/lib/trustworthy-lesson";
import { ProgramDetail } from "@/app/components/program-detail";
import { WorkspaceLaunchSection } from "@/app/components/workspace-launch";
import {findPlanned, plannedCourses} from "@/lib/curriculum";
import {PlannedCoursePanel} from "@/app/components/curriculum-map";
import { FieldguidePage } from "@/app/components/fieldguide-page";

// 静态导出要求动态路由声明全部合法 slug：
// 站内课程（academy.json 程序）+ 标准课程目录 + 可信压测实训课 + 待上线规划课。
export function generateStaticParams() {
  const slugs = new Set<string>();
  for (const p of programs) slugs.add(p.slug);
  for (const c of standardCourses) slugs.add(c.slug);
  slugs.add(referenceLesson.courseSlug);
  for (const p of plannedCourses) slugs.add(p.slug);
  return [...slugs].map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const planned=findPlanned(slug);
  const program = findProgram(slug);
  if(planned)return {title:planned.title+" · 待上线",description:planned.why};
  if (program) return { title: program.title, description: program.subtitle };
  const course = await getCourse(slug);
  if (!course) return { title: "课程未找到" };
  return {
    title: course.title,
    description: course.subtitle,
  };
}

function formatDuration(seconds: number): string {
  if (!seconds) return "--";
  const m = Math.floor(seconds / 60);
  return m >= 60 ? `${Math.floor(m / 60)}h${m % 60}m` : `${m}min`;
}

export default function CourseDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <>
      <Suspense
        fallback={
          <div className="container" style={{ padding: 64, color: "var(--text-dim)" }}>
            加载中…
          </div>
        }
      >
        <CourseBody params={params} />
      </Suspense>
      <Suspense fallback={null}>
        <CourseWorkspace params={params} />
      </Suspense>
    </>
  );
}

async function CourseWorkspace({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <WorkspaceLaunchSection slug={slug} />;
}

async function CourseBody({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const program = findProgram(slug);
  if(findPlanned(slug))return <PlannedCoursePanel slug={slug}/>;
  if (program?.sku === "fieldguide") return <FieldguidePage />;
  if (program) return <ProgramDetail program={program} />;
  const course = await getCourse(slug);
  if (!course) notFound();

  const totalLessons = course.chapters.reduce((sum, c) => sum + c.lessons.length, 0);

  return (
    <>
      <section className="course-hero">
        <div className="container">
          <h1>{course.title}</h1>
          <p className="subtitle">{course.subtitle}</p>
          <div className="tags">
            {course.tags.map((tag) => (
              <span key={tag} className="tag">
                {tag}
              </span>
            ))}
          </div>
          <div className="buy-card">
            <span className="buy-price">{formatPrice(course.price_cents)}</span>
            <span style={{ color: "var(--text-dim)", fontSize: 14 }}>
              {totalLessons} 节课 · 内容访问期以订单说明为准
            </span>
            <Link href={`/learn/${course.slug}`} className="btn btn-primary">
              立即学习
            </Link>
            <Link href={`/checkout/${course.slug}`} className="btn btn-ghost">购买课程</Link>
          </div>
        </div>
      </section>

      {course.description && (
        <section className="container" style={{ maxWidth: 850, padding: "32px 24px 0" }}>
          <h2>课程介绍</h2>
          <p style={{ color: "var(--text-dim)", lineHeight: 1.9, margin: "16px 0" }}>
            {course.description}
          </p>
        </section>
      )}

      <section className="curriculum container">
        <h2>课程大纲</h2>
        {course.chapters.map((chapter) => (
          <div key={chapter.id} className="chapter">
            <div className="chapter-title">{chapter.title}</div>
            {chapter.lessons.map((lesson) => (
              <div key={lesson.id} className="lesson-row">
                <span>{lesson.title}</span>
                {lesson.is_free_preview && (
                  <>
                    <span className="badge-free">免费试听</span>
                    <Link href={`/learn/${course.slug}?lesson=${lesson.id}`} className="see-all">
                      观看 →
                    </Link>
                  </>
                )}
                {!lesson.is_free_preview && <span className="badge-lock">🔒 购买后观看</span>}
                <span className="duration">{formatDuration(lesson.duration_s)}</span>
              </div>
            ))}
          </div>
        ))}
      </section>
    </>
  );
}
