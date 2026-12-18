import Link from "next/link";
import type { IntermediateCourse } from "@/lib/intermediate-courses";
import { applicationBrief } from "@/lib/course-directory";
import { CourseBrief } from "./course-brief";
import "../intermediate-course.css";

export function IntermediateKit({ course }: { course: IntermediateCourse }) {
  return (
    <a className="btn btn-ghost" href={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${course.archive}`} download>
      下载实战工具包
    </a>
  );
}

export function IntermediateCoursePage({ course }: { course: IntermediateCourse }) {
  return (
    <div className="applied-course" data-course={course.key}>
      <header className="applied-hero">
        <div className="container applied-hero-grid">
          <div>
            <nav className="applied-breadcrumb" aria-label="当前位置">
              <Link href="/courses#applied">应用级课程</Link> / {course.label}
            </nav>
            <h1>{course.title}</h1>
            <p className="applied-hero-lede">{course.goal}</p>
            <p className="applied-meta">{course.days.length} 天 · {course.lessons.length} 章 · {course.minutes / 60} 小时训练</p>
            <div className="applied-actions">
              <Link className="btn btn-primary" href={course.lessons[0].route}>开始第一章</Link>
              <IntermediateKit course={course} />
            </div>
          </div>
          <aside className="applied-summary" aria-label="毕业项目">
            <p className="applied-meta">毕业项目</p>
            <h2>{course.project}</h2>
            <p>{course.outcome}</p>
            <dl>
              <dt>适合对象</dt><dd>{course.audience}</dd>
            </dl>
          </aside>
        </div>
      </header>
      <CourseBrief brief={applicationBrief(course)} />

      <nav className="applied-section-nav container" aria-label="课程内容">
        <a href="#lessons">五天安排</a>
        <a href="#samples">练习样例</a>
        <a href="#assessment">项目验收</a>
        <a href="#download">资料下载</a>
      </nav>

      <section className="container applied-section" id="lessons" aria-labelledby="applied-plan-title">
        <h2 id="applied-plan-title">五天学习安排</h2>
        <p>{course.starter}</p>
        <div className="applied-days">
          {course.days.map((day) => (
            <section className="applied-day" key={day.number}>
              <header>
                <p className="applied-meta">第 {day.number} 天 · {day.minutes} 分钟</p>
                <h3>{day.theme}</h3>
                <p>当日交付 {day.deliverable}</p>
              </header>
              <ol>
                {course.lessons.filter((lesson) => lesson.day === day.number).map((lesson) => (
                  <li key={lesson.id}>
                    <Link href={lesson.route}>
                      <strong>{String(lesson.number).padStart(2, "0")}　{lesson.title}</strong>
                      <span>{lesson.minutes} 分钟 <span aria-hidden="true">→</span></span>
                    </Link>
                    <p>{lesson.deliverable}</p>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      </section>

      <section className="container applied-section" id="samples" aria-labelledby="applied-samples-title">
        <h2 id="applied-samples-title">练习样例</h2>
        <p>{course.boundary}</p>
        {Object.entries(course.samples).map(([name, sample]) => (
          <details className="applied-disclosure" key={name}>
            <summary>{name}</summary>
            <pre>{sample}</pre>
          </details>
        ))}
      </section>

      <section className="container applied-section" id="assessment" aria-labelledby="applied-assessment-title">
        <h2 id="applied-assessment-title">毕业项目怎么验收</h2>
        <p>五项各 4 分，16/20 分通过。质量核验和风险与移交各至少 2 分。发现关键事实错误、越权或未授权发布，修正后重新验收。</p>
        <dl className="applied-criteria">
          {course.assessment.map(({ dimension, criterion }) => (
            <div key={dimension}><dt>{dimension}</dt><dd>{criterion}</dd></div>
          ))}
        </dl>
      </section>

      <section className="applied-download" id="download" aria-labelledby="applied-download-title">
        <div className="container applied-section">
          <h2 id="applied-download-title">带走整套训练资料</h2>
          <dl className="applied-files">
            {course.files.map(({ name, description }) => (
              <div key={name}><dt>{description}</dt><dd><code>{name}</code></dd></div>
            ))}
          </dl>
          <IntermediateKit course={course} />
        </div>
      </section>
    </div>
  );
}
