import { BeginnerChapterInfographic } from "@/app/components/beginner-chapter-infographic";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { pbLessons } from "@/content/personal-brand-lessons";
import "../lesson.css";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return pbLessons.map((lesson) => ({ slug: lesson.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const lesson = pbLessons.find((l) => l.slug === slug);
  if (!lesson) return { title: "课程未找到" };
  return {
    title: `${lesson.title} - AI 个人品牌训战营`,
    description: lesson.objective,
  };
}

export default async function LessonPage({ params }: Props) {
  const { slug } = await params;
  const lesson = pbLessons.find((l) => l.slug === slug);
  if (!lesson) notFound();

  const currentIndex = pbLessons.findIndex((l) => l.slug === slug);
  const prev = currentIndex > 0 ? pbLessons[currentIndex - 1] : null;
  const next =
    currentIndex < pbLessons.length - 1 ? pbLessons[currentIndex + 1] : null;

  return (
    <article className="pb-lesson-page">
      {/* Breadcrumb */}
      <nav className="pb-lesson-breadcrumb">
        <Link href="/personal-brand-camp">训战营</Link>
        <span> / </span>
        <span className="pb-lesson-breadcrumb-current">{lesson.title}</span>
      </nav>

      {/* Header */}
      <header className="pb-lesson-header">
        <div className="pb-lesson-meta">
          <span className="pb-lesson-day-badge">Day {lesson.day}</span>
          <span className="pb-lesson-module-tag">{lesson.module}</span>
          <span className="pb-lesson-duration-tag">{lesson.duration}</span>
        </div>
        <h1>{lesson.title}</h1>
        <p className="pb-lesson-objective">{lesson.objective}</p>
      </header>

      {/* Scenario */}
      <div className="pb-lesson-scenario">
        <span className="pb-lesson-scenario-label">📌 场景</span>
        <p>{lesson.scenario}</p>
      </div>

      <BeginnerChapterInfographic course="personal-brand" slug={slug} title={lesson.title} />
      {/* Content */}
      <div className="pb-lesson-content">
        {/* Steps */}
        <section className="pb-lesson-section">
          <h2>
            <span className="pb-lesson-section-icon">🎯</span>
            学习步骤
          </h2>
          <div className="pb-lesson-steps">
            {lesson.steps.map((step, i) => (
              <div key={i} className="pb-lesson-step">
                <h3>{step.title}</h3>
                <div
                  className="pb-lesson-step-content"
                  dangerouslySetInnerHTML={{
                    __html: step.content
                      .replace(/\n/g, "<br>")
                      .replace(
                        /```text\n([\s\S]*?)```/g,
                        '<div class="pb-lesson-prompt-box"><pre class="pb-lesson-prompt">$1</pre></div>'
                      )
                      .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
                      .replace(/`(.*?)`/g, "<code>$1</code>")
                      .replace(
                        /- \[ \] (.+?)(?=<br>|$)/g,
                        '<li class="pb-lesson-checklist-item">$1</li>'
                      ),
                  }}
                />
              </div>
            ))}
          </div>
        </section>

        {/* Template */}
        <section className="pb-lesson-section">
          <h2>
            <span className="pb-lesson-section-icon">📝</span>
            模板
          </h2>
          <p className="pb-lesson-section-desc">
            复制以下模板，根据你的实际情况替换变量。
          </p>
          <div className="pb-lesson-prompt-box">
            <pre className="pb-lesson-prompt">{lesson.template.prompt}</pre>
          </div>
        </section>

        {/* Checklist */}
        <section className="pb-lesson-section">
          <h2>
            <span className="pb-lesson-section-icon">✅</span>
            验证清单
          </h2>
          <p className="pb-lesson-section-desc">
            AI 输出后，逐项检查以下内容。全部通过才能直接使用。
          </p>
          <ul className="pb-lesson-checklist">
            {lesson.exercise.checklist.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </section>

        {/* Mistakes */}
        <section className="pb-lesson-section">
          <h2>
            <span className="pb-lesson-section-icon">⚠️</span>
            常见错误
          </h2>
          <p className="pb-lesson-section-desc">
            这些是新手最容易踩的坑。提前了解可以节省大量返工时间。
          </p>
          <div className="pb-lesson-mistakes">
            {lesson.mistakes.map((m, i) => (
              <div key={i} className="pb-lesson-mistake-card">
                <div className="pb-lesson-mistake-header">
                  <span className="pb-lesson-mistake-num">错误 {i + 1}</span>
                  <span className="pb-lesson-mistake-title">{m.mistake}</span>
                </div>
                <div className="pb-lesson-mistake-fix">
                  <strong>正确做法：</strong>
                  {m.fix}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Exercise */}
        <section className="pb-lesson-section">
          <h2>
            <span className="pb-lesson-section-icon">🚀</span>
            练习任务
          </h2>
          <div className="pb-lesson-exercise">
            <span className="pb-lesson-exercise-label">练习</span>
            <h3>{lesson.exercise.task}</h3>
            <p>
              <strong>交付物：</strong>
              {lesson.exercise.deliverable}
            </p>
          </div>
        </section>
      </div>

      {/* Navigation */}
      <nav className="pb-lesson-nav">
        {prev ? (
          <Link
            href={`/personal-brand-camp/lessons/${prev.slug}`}
            className="pb-lesson-nav-link"
          >
            <span className="pb-lesson-nav-dir">← 上一课</span>
            <span className="pb-lesson-nav-title">{prev.title}</span>
          </Link>
        ) : (
          <div />
        )}
        {next ? (
          <Link
            href={`/personal-brand-camp/lessons/${next.slug}`}
            className="pb-lesson-nav-link pb-lesson-nav-next"
          >
            <span className="pb-lesson-nav-dir">下一课 →</span>
            <span className="pb-lesson-nav-title">{next.title}</span>
          </Link>
        ) : (
          <Link
            href="/personal-brand-camp"
            className="pb-lesson-nav-link pb-lesson-nav-next"
          >
            <span className="pb-lesson-nav-dir">返回课程 →</span>
            <span className="pb-lesson-nav-title">查看报名详情</span>
          </Link>
        )}
      </nav>
    </article>
  );
}
