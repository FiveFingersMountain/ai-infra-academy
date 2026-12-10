import Link from "next/link";
import { guidedPractices, learningPaths, practiceHref, type GuidedPractice } from "@/lib/learning-paths";

export function LearningPathCards() {
  return (
    <section className="container paths-section" id="learning-levels" aria-labelledby="learning-levels-title">
      <div className="paths-section-heading">
        <h2 id="learning-levels-title">按你想完成的事选课</h2>
        <p>从当前基础开始。已经会用 AI，可以直接进入应用项目或专业课程。</p>
      </div>
      <div className="paths-grid">
        {learningPaths.map((level) => (
          <article className="paths-card" data-track={level.id} key={level.id}>
            <span className="paths-track-name">{level.label}</span>
            <h3>{level.title}</h3>
            <p>{level.audience}</p>
            <dl className="paths-card-outcome"><dt>学完能做</dt><dd>{level.outcome}</dd></dl>
            <Link href={level.href} className="paths-link">{level.action} <span aria-hidden="true">→</span></Link>
          </article>
        ))}
      </div>
    </section>
  );
}

export function MeetingWorkSample() {
  const example = guidedPractices.find((item) => item.slug === "meeting-actions")!;
  return (
    <article className="paths-work-sample" aria-labelledby="work-sample-title">
      <div className="paths-work-source">
        <p>WorkBuddy 跟练示例</p>
        <h2 id="work-sample-title">把会后讨论变成行动清单</h2>
        <blockquote>{example.source.lines[0]}</blockquote>
      </div>
      <div className="paths-work-result">
        <dl>
          {example.examples.slice(0, 2).map((item) => (
            <div key={item.label}><dt>{item.label}</dt><dd>{item.value}</dd></div>
          ))}
        </dl>
        <Link href={practiceHref(example.slug)} className="paths-link">试做会议行动清单 <span aria-hidden="true">→</span></Link>
      </div>
    </article>
  );
}

export function PracticeCard({ practice }: { practice: GuidedPractice }) {
  return (
    <article className="paths-card paths-practice-card" data-track={practice.level}>
      <p className="paths-course-meta">免费跟练 · 约 {practice.minutes} 分钟</p>
      <h3>{practice.title}</h3>
      <p>{practice.summary}</p>
      <dl className="paths-card-outcome"><dt>最终成果</dt><dd>{practice.deliverable}</dd></dl>
      <Link href={practiceHref(practice.slug)} className="paths-link">开始跟练 <span aria-hidden="true">→</span><span className="sr-only"> · {practice.title}</span></Link>
    </article>
  );
}
