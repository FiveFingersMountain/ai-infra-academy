import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { IntermediateKit } from "@/app/components/intermediate-course-page";
import { PracticeCheck, PracticePrompt } from "@/app/components/guided-practice-controls";
import { intermediateCourses } from "@/lib/intermediate-courses";

type PageProps = { params: Promise<{ course: string; lesson: string }> };

export function generateStaticParams() {
  return intermediateCourses.flatMap((course) =>
    course.lessons.map((lesson) => ({ course: course.slug, lesson: lesson.id })),
  );
}

export const dynamicParams = false;

async function getLesson(params: PageProps["params"]) {
  const { course: slug, lesson: id } = await params;
  const course = intermediateCourses.find((entry) => entry.slug === slug);
  const lesson = course?.lessons.find((entry) => entry.id === id);
  if (!course || !lesson) notFound();
  return { course, lesson };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { course, lesson } = await getLesson(params);
  return { title: `${lesson.title}｜${course.title}`, description: lesson.objective };
}

export default async function LessonPage({ params }: PageProps) {
  const { course, lesson } = await getLesson(params);
  const previous = course.lessons[lesson.number - 2];
  const next = course.lessons[lesson.number];
  const coursePath = `/${course.slug}`;
  const answer = lesson.number % 2;
  const options = answer === 0 ? [lesson.reference, lesson.fail] : [lesson.fail, lesson.reference];

  return (
    <article className="container applied-lesson applied-course" data-course={course.key}>
      <header>
        <nav className="applied-breadcrumb" aria-label="当前位置">
          <Link href="/courses#applied">应用级</Link> / <Link href={`${coursePath}#lessons`}>{course.title}</Link>
        </nav>
        <p className="applied-meta">第 {lesson.day} 天 · 第 {lesson.number} 章 · {lesson.minutes} 分钟</p>
        <h1>{lesson.title}</h1>
        <p className="applied-hero-lede">{lesson.objective}</p>
      </header>

      <figure className="applied-guide">
        <Image src={lesson.image} alt={`${lesson.title}导学图，汇总下文的目标、步骤与验收条件`} width={1440} height={810} />
      </figure>

      <section className="applied-lesson-section" aria-labelledby="applied-sample-title">
        <h2 id="applied-sample-title">准备练习材料</h2>
        <p>项目为「{course.project}」。{previous && `在 ${previous.deliverable} 的基础上继续练习。`}</p>
        <details className="applied-disclosure">
          <summary>查看本章样例 {lesson.sample}</summary>
          <pre>{course.samples[lesson.sample]}</pre>
        </details>
        <Link href={`${coursePath}#samples`}>查看同项目的全部样例</Link>
      </section>

      <section className="applied-lesson-section" aria-labelledby="applied-steps-title">
        <h2 id="applied-steps-title">完成练习</h2>
        <ol className="applied-steps">
          {lesson.steps.map((step) => <li key={step.title}><h3>{step.title}</h3><p>{step.detail}</p></li>)}
        </ol>
        <PracticePrompt text={lesson.prompt} />
        {lesson.referenceLink && (
          <p className="applied-source"><a href={lesson.referenceLink.href} target="_blank" rel="noreferrer">
            {lesson.referenceLink.label} ↗
          </a></p>
        )}
      </section>

      <section className="applied-lesson-section" aria-labelledby="applied-challenge-title">
        <h2 id="applied-challenge-title">独立挑战</h2>
        <p className="applied-meta">{lesson.blocks[2]} 分钟</p>
        <p>{lesson.challenge}</p>
      </section>

      <section className="applied-lesson-section" aria-labelledby="applied-check-title">
        <h2 id="applied-check-title">核验本章交付</h2>
        <p className="applied-lesson-output">{lesson.deliverable}</p>
        <p>{lesson.check}</p>
        <p>保存产物版本、核验证据和修订记录后再做自测。</p>
        <PracticeCheck check={{ question: "哪种做法符合本章交付要求？", options, answer, explanation: lesson.reference }} />
        {!next && <Link href={`${coursePath}#assessment`}>按项目量表复核并交接</Link>}
      </section>

      <nav className="applied-lesson-nav" aria-label="章节导航">
        <Link href={previous?.route ?? `${coursePath}#lessons`}>
          {previous ? `← 上一章 · ${previous.title}` : "← 返回课程目录"}
        </Link>
        <Link href={next?.route ?? `${coursePath}#assessment`}>
          {next ? `下一章 · ${next.title} →` : "毕业项目验收 →"}
        </Link>
      </nav>
      <div className="applied-actions"><IntermediateKit course={course} /></div>
    </article>
  );
}
