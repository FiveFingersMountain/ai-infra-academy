import Link from "next/link";
import { notFound } from "next/navigation";
import { PracticeCheck, PracticePrompt } from "@/app/components/guided-practice-controls";
import { guidedPractices, learningPaths, practiceHref } from "@/lib/learning-paths";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return guidedPractices.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const practice = guidedPractices.find((item) => item.slug === slug);
  return practice ? { title: practice.title, description: practice.summary } : {};
}

export default async function GuidedPracticePage({ params }: Props) {
  const { slug } = await params;
  const practice = guidedPractices.find((item) => item.slug === slug);
  if (!practice) notFound();

  const level = learningPaths.find((item) => item.id === practice.level)!;
  const next = guidedPractices[guidedPractices.indexOf(practice) + 1];
  return (
    <article className="paths-lesson">
      <header className="paths-lesson-heading">
        <div className="container">
          <Link href={level.href} className="paths-link">← {level.label}课程</Link>
          <h1>{practice.title}</h1>
          <p>{practice.summary}</p>
          <dl className="paths-lesson-facts">
            <div><dt>预计用时</dt><dd>{practice.minutes} 分钟</dd></div>
            <div><dt>开始前需要</dt><dd>{practice.readiness}</dd></div>
            <div><dt>最终成果</dt><dd>{practice.deliverable}</dd></div>
          </dl>
        </div>
      </header>
      <div className="container paths-lesson-grid">
        <div>
          <section aria-labelledby="practice-steps">
            <h2 id="practice-steps">跟练步骤</h2>
            <p>使用 WorkBuddy 或你手边的 AI 助手，先写自己的任务说明，再对照参考提示词。</p>
            <ol className="paths-steps">
              {practice.steps.map((step) => <li key={step.title}><h3>{step.title}</h3><p>{step.detail}</p></li>)}
            </ol>
            <PracticePrompt text={practice.prompt} />
          </section>
          <section className="paths-lesson-check" aria-labelledby="practice-check-title">
            <h2 id="practice-check-title">检查你的判断</h2>
            <PracticeCheck check={practice.check} />
            <details className="paths-disclosure">
              <summary>查看参考成果</summary>
              <dl>{practice.examples.map((item) => <div key={item.label}><dt>{item.label}</dt><dd>{item.value}</dd></div>)}</dl>
            </details>
          </section>
          {next ? <Link href={practiceHref(next.slug)} className="paths-link">下一项练习 · {next.title} →</Link>
            : <Link href="/courses#professional" className="paths-link">继续探索专业级课程 →</Link>}
        </div>
        <aside className="paths-materials" aria-label="练习材料">
          <section>
            <h2>{practice.source.title}</h2>
            <ul>{practice.source.lines.map((line) => <li key={line}>{line}</li>)}</ul>
          </section>
          <section>
            <h2>交付前核对</h2>
            <ul>{practice.criteria.map((item) => <li key={item}>{item}</li>)}</ul>
          </section>
        </aside>
      </div>
    </article>
  );
}
