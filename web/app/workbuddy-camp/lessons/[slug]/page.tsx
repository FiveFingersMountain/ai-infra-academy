import { BeginnerChapterInfographic } from "@/app/components/beginner-chapter-infographic";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { lessons } from "@/content/camp-lessons";
import "../lesson.css";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return lessons.map((lesson) => ({ slug: lesson.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const lesson = lessons.find((l) => l.slug === slug);
  if (!lesson) return { title: "课程未找到" };
  return {
    title: `${lesson.title} - WorkBuddy 实战营`,
    description: lesson.objective,
  };
}

export default async function LessonPage({ params }: Props) {
  const { slug } = await params;
  const lesson = lessons.find((l) => l.slug === slug);
  if (!lesson) notFound();

  const currentIndex = lessons.findIndex((l) => l.slug === slug);
  const prev = currentIndex > 0 ? lessons[currentIndex - 1] : null;
  const next =
    currentIndex < lessons.length - 1 ? lessons[currentIndex + 1] : null;

  return (
    <article className="lesson-page">
      {/* Breadcrumb */}
      <nav className="lesson-breadcrumb">
        <Link href="/workbuddy-camp">实战营</Link>
        <span> / </span>
        <span className="lesson-breadcrumb-current">{lesson.title}</span>
      </nav>

      {/* Header */}
      <header className="lesson-header">
        <div className="lesson-meta">
          <span className="lesson-day-badge">Day {lesson.day}</span>
          <span className="lesson-module-tag">{lesson.module}</span>
          <span className="lesson-duration-tag">{lesson.duration}</span>
        </div>
        <h1>{lesson.title}</h1>
        <p className="lesson-objective">{lesson.objective}</p>
      </header>

      {/* Scenario */}
      <div className="lesson-scenario">
        <span className="lesson-scenario-label">📌 场景</span>
        <p>{lesson.scenario}</p>
      </div>

      <BeginnerChapterInfographic course="workbuddy" slug={slug} title={lesson.title} />
      {/* Content */}
      <div className="lesson-content">
        {/* Steps */}
        <section className="lesson-section">
          <h2>
            <span className="lesson-section-icon">🎯</span>
            学习步骤
          </h2>
          <div className="lesson-steps">
            {lesson.steps.map((step, i) => (
              <div key={i} className="lesson-step">
                <h3>{step.title}</h3>
                <div
                  className="lesson-step-content"
                  dangerouslySetInnerHTML={{
                    __html: step.content
                      .replace(/\n/g, "<br>")
                      .replace(
                        /```text\n([\s\S]*?)```/g,
                        '<div class="lesson-prompt-box"><pre class="lesson-prompt">$1</pre></div>'
                      )
                      .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
                      .replace(/`(.*?)`/g, "<code>$1</code>")
                      .replace(
                        /- \[ \] (.+?)(?=<br>|$)/g,
                        '<li class="lesson-checklist-item">$1</li>'
                      ),
                  }}
                />
              </div>
            ))}
          </div>
        </section>

        {/* Template */}
        <section className="lesson-section">
          <h2>
            <span className="lesson-section-icon">📝</span>
            模板
          </h2>
          <p className="lesson-section-desc">
            复制以下模板，根据你的实际情况替换变量。
          </p>
          <div className="lesson-prompt-box">
            <pre className="lesson-prompt">{lesson.template.prompt}</pre>
          </div>
        </section>

        {/* Checklist */}
        <section className="lesson-section">
          <h2>
            <span className="lesson-section-icon">✅</span>
            验证清单
          </h2>
          <p className="lesson-section-desc">
            AI 输出后，逐项检查以下内容。全部通过才能直接使用。
          </p>
          <ul className="lesson-checklist">
            {lesson.exercise.checklist.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </section>

        {/* Mistakes */}
        <section className="lesson-section">
          <h2>
            <span className="lesson-section-icon">⚠️</span>
            常见错误
          </h2>
          <p className="lesson-section-desc">
            这些是新手最容易踩的坑。提前了解可以节省大量返工时间。
          </p>
          <div className="lesson-mistakes">
            {lesson.mistakes.map((m, i) => (
              <div key={i} className="lesson-mistake-card">
                <div className="lesson-mistake-header">
                  <span className="lesson-mistake-num">错误 {i + 1}</span>
                  <span className="lesson-mistake-title">{m.mistake}</span>
                </div>
                <div className="lesson-mistake-fix">
                  <strong>正确做法：</strong>
                  {m.fix}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Exercise */}
        <section className="lesson-section">
          <h2>
            <span className="lesson-section-icon">🚀</span>
            练习任务
          </h2>
          <div className="lesson-exercise">
            <span className="lesson-exercise-label">练习</span>
            <h3>{lesson.exercise.task}</h3>
            <p>
              <strong>交付物：</strong>
              {lesson.exercise.deliverable}
            </p>
          </div>
        </section>
      </div>

      {/* Navigation */}
      <nav className="lesson-nav">
        {prev ? (
          <Link
            href={`/workbuddy-camp/lessons/${prev.slug}`}
            className="lesson-nav-link"
          >
            <span className="lesson-nav-dir">← 上一课</span>
            <span className="lesson-nav-title">{prev.title}</span>
          </Link>
        ) : (
          <div />
        )}
        {next ? (
          <Link
            href={`/workbuddy-camp/lessons/${next.slug}`}
            className="lesson-nav-link lesson-nav-next"
          >
            <span className="lesson-nav-dir">下一课 →</span>
            <span className="lesson-nav-title">{next.title}</span>
          </Link>
        ) : (
          <Link
            href="/workbuddy-camp"
            className="lesson-nav-link lesson-nav-next"
          >
            <span className="lesson-nav-dir">返回课程 →</span>
            <span className="lesson-nav-title">查看报名详情</span>
          </Link>
        )}
      </nav>
    </article>
  );
}
