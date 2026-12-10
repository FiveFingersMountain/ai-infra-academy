import Link from "next/link";
import { Catalog } from "../components/catalog";
import { PracticeCard } from "../components/learning-paths";
import { programs } from "@/lib/academy";
import { guidedPractices, learningPaths } from "@/lib/learning-paths";

export const metadata = {
  title: "按入门、应用和专业级选课",
  description: "从 WorkBuddy 办公入门开始，也可直接练习应用项目，或按系统架构筛选专业级 AI 工程课程。",
};

export default function CoursesPage() {
  return (
    <div className="ax-page paths-catalog">
      <header className="container paths-catalog-heading">
        <h1>选一门适合现在的课</h1>
        <p>第一次用 AI、想做完整项目，或准备深入工程，都可以从对应级别开始。</p>
        <nav className="paths-catalog-nav" aria-label="课程级别">
          {learningPaths.map((level) => (
            <Link key={level.id} href={`#${level.id}`} data-track={level.id}>
              <strong>{level.label}</strong><span>{level.title}</span><span aria-hidden="true">↓</span>
            </Link>
          ))}
        </nav>
      </header>

      <section className="container paths-section" id="beginner" aria-labelledby="beginner-title">
        <div className="paths-section-heading">
          <h2 id="beginner-title">入门级</h2>
          <p>没有编程基础也能开始，从写清一个请求到独立完成第一个办公任务。</p>
        </div>
        <div className="paths-grid paths-grid-two">
          <article className="paths-card paths-practice-card" data-track="beginner">
            <p className="paths-course-meta">免费课程 · 3 天学习路线</p>
            <h3>WorkBuddy 办公入门</h3>
            <p>用真实办公案例练习文档、表格和汇报，学会检查 AI 的输出。</p>
            <dl className="paths-card-outcome"><dt>最终成果</dt><dd>周报、数据表和汇报提纲</dd></dl>
            <Link href="/workbuddy" className="paths-link">免费学 WorkBuddy <span aria-hidden="true">→</span></Link>
          </article>
          {guidedPractices.filter((practice) => practice.level === "beginner").map((practice) => <PracticeCard key={practice.slug} practice={practice} />)}
        </div>
        <div className="paths-camp-banner">
          <div>
            <p className="paths-camp-eyebrow">进阶推荐 · ¥2,980</p>
            <h3>WorkBuddy 3 天 AI 办公实战营</h3>
            <p>带走 15 个可直接复用的工作流模板，每个配验证清单和常见错误库。直播带练，学完就会用。</p>
          </div>
          <Link href="/workbuddy-camp" className="btn btn-primary">查看实战营 <span aria-hidden="true">→</span></Link>
        </div>
      </section>

      <div className="paths-band">
        <section className="container paths-section" id="applied" aria-labelledby="applied-title">
          <div className="paths-section-heading">
            <h2 id="applied-title">应用级</h2>
            <p>适合已经会向 AI 助手提要求的人。用样例材料完成任务，练出自己能重复使用的模板和检查清单。</p>
          </div>
          <div className="paths-grid paths-grid-two">
            {guidedPractices.filter((practice) => practice.level === "applied").map((practice) => <PracticeCard key={practice.slug} practice={practice} />)}
          </div>
        </section>
      </div>

      <section className="paths-professional" id="professional" aria-labelledby="professional-title">
        <div className="container paths-section-heading paths-heading-action">
          <div><h2 id="professional-title">专业级</h2><p>沿 AI 工程方向学习原理、实验和系统交付。每门课有独立先修要求。</p></div>
          <Link href="/curriculum" className="paths-link">查看六层工程地图 →</Link>
        </div>
        <Catalog programs={programs} />
      </section>
    </div>
  );
}
