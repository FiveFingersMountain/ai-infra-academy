import { BeginnerChapterInfographic } from "@/app/components/beginner-chapter-infographic";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import "../lesson.css";
import { lessons } from "@/content/content-creator-lessons";

export function generateStaticParams() { return lessons.map((l) => ({ slug: l.slug })); }

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const lesson = lessons.find((l) => l.slug === slug);
  if (!lesson) return { title: "课程未找到" };
  return { title: `${lesson.title} - AI 内容创作训战营`, description: lesson.objective };
}

export default async function LessonPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const lesson = lessons.find((l) => l.slug === slug);
  if (!lesson) notFound();
  const idx = lessons.findIndex((l) => l.slug === slug);
  const prev = idx > 0 ? lessons[idx - 1] : null;
  const next = idx < lessons.length - 1 ? lessons[idx + 1] : null;

  return (
    <article className="lesson-page">
      <nav className="lesson-breadcrumb">
        <Link href="/content-creator-camp">内容创作训战营</Link><span> / </span>
        <span className="lesson-breadcrumb-current">{lesson.title}</span>
      </nav>
      <header className="lesson-header">
        <div className="lesson-meta">
          <span className="lesson-day-badge">Day {lesson.day}</span>
          <span className="lesson-module-tag">{lesson.module}</span>
          <span className="lesson-duration-tag">{lesson.duration}</span>
        </div>
        <h1>{lesson.title}</h1>
        <p className="lesson-objective">{lesson.objective}</p>
      </header>
      <div className="lesson-scenario">
        <span className="lesson-scenario-label">📌 场景</span>
        <p>{lesson.scenario}</p>
      </div>
      <BeginnerChapterInfographic course="content-creator" slug={slug} title={lesson.title} />
      <div className="lesson-content">
        <section className="lesson-section">
          <h2><span className="lesson-section-icon">🎯</span>学习步骤</h2>
          <div className="lesson-steps">
            {lesson.steps.map((step, i) => (
              <div key={i} className="lesson-step">
                <h3>{step.title}</h3>
                <div className="lesson-step-content" dangerouslySetInnerHTML={{ __html: step.content.replace(/\n/g, "<br>").replace(/```text\n([\s\S]*?)```/g, '<div class="lesson-prompt-box"><pre class="lesson-prompt">$1</pre></div>').replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>").replace(/`(.*?)`/g, "<code>$1</code>").replace(/- \[ \] (.+?)(?=<br>|$)/g, '<li class="lesson-checklist-item">$1</li>') }} />
              </div>
            ))}
          </div>
        </section>
        <section className="lesson-section">
          <h2><span className="lesson-section-icon">📝</span>模板</h2>
          <p className="lesson-section-desc">复制以下模板，根据你的实际情况替换变量。</p>
          <div className="lesson-prompt-box"><pre className="lesson-prompt">{lesson.template.prompt}</pre></div>
        </section>
        <section className="lesson-section">
          <h2><span className="lesson-section-icon">✅</span>验证清单</h2>
          <p className="lesson-section-desc">AI 输出后，逐项检查。全部通过才能直接使用。</p>
          <ul className="lesson-checklist">{lesson.exercise.checklist.map((item, i) => <li key={i}>{item}</li>)}</ul>
        </section>
        <section className="lesson-section">
          <h2><span className="lesson-section-icon">⚠️</span>常见错误</h2>
          <div className="lesson-mistakes">
            {lesson.mistakes.map((m, i) => (
              <div key={i} className="lesson-mistake-card">
                <div className="lesson-mistake-header"><span className="lesson-mistake-num">错误 {i + 1}</span><span className="lesson-mistake-title">{m.mistake}</span></div>
                <div className="lesson-mistake-fix"><strong>正确做法：</strong>{m.fix}</div>
              </div>
            ))}
          </div>
        </section>
        <section className="lesson-section">
          <h2><span className="lesson-section-icon">🚀</span>练习任务</h2>
          <div className="lesson-exercise">
            <span className="lesson-exercise-label">练习</span>
            <h3>{lesson.exercise.task}</h3>
            <p><strong>交付物：</strong>{lesson.exercise.deliverable}</p>
          </div>
        </section>
      </div>
      <nav className="lesson-nav">
        {prev ? <Link href={`/content-creator-camp/lessons/${prev.slug}`} className="lesson-nav-link"><span className="lesson-nav-dir">← 上一课</span><span className="lesson-nav-title">{prev.title}</span></Link> : <div />}
        {next ? <Link href={`/content-creator-camp/lessons/${next.slug}`} className="lesson-nav-link lesson-nav-next"><span className="lesson-nav-dir">下一课 →</span><span className="lesson-nav-title">{next.title}</span></Link> : <Link href="/content-creator-camp" className="lesson-nav-link lesson-nav-next"><span className="lesson-nav-dir">返回课程 →</span><span className="lesson-nav-title">查看报名详情</span></Link>}
      </nav>
    </article>
  );
}
