import Link from "next/link";
import Image from "next/image";
import { Catalog } from "../components/catalog";
import { PracticeCard } from "../components/learning-paths";
import { programs } from "@/lib/academy";
import { guidedPractices, learningPaths } from "@/lib/learning-paths";

const professionalTracks = [
  {
    id: "professional-inference",
    number: "01",
    title: "推理工程",
    summary: "先用实验找到有效优化，再把服务扩展为多卡、多租户的生产系统。",
    route: "大模型推理加速 → 大模型服务上线",
    courses: [
      { sku: "p1", poster: "inference-optimization.webp" },
      { sku: "p2", poster: "production-inference.webp" },
    ],
  },
  {
    id: "professional-platform-training",
    number: "02",
    title: "算力平台与训练",
    summary: "面向 GPU 资源调度、分布式训练、故障恢复与后训练流水线。",
    route: "GPU 与昇腾实战 · 大模型训练实战",
    courses: [
      { sku: "p3", poster: "gpu-platform.webp" },
      { sku: "p4", poster: "distributed-training.webp" },
    ],
  },
  {
    id: "professional-projects",
    number: "03",
    title: "项目交付与研究进阶",
    summary: "把知识落到可复查的工程作品，再围绕真实问题完成研究式交付。",
    route: "AI 项目实战 → AI 性能研究",
    courses: [
      { sku: "u3", poster: "portfolio-camp.webp" },
      { sku: "u4", poster: "engineering-research.webp" },
    ],
  },
];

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
            <p className="paths-course-meta">初级课程 · 3 天学习路线</p>
            <h3>WorkBuddy 办公入门</h3>
            <p>用真实办公案例练习文档、表格和汇报，学会检查 AI 的输出。</p>
            <dl className="paths-card-outcome"><dt>最终成果</dt><dd>周报、数据表和汇报提纲</dd></dl>
            <Link href="/workbuddy" className="paths-link">进入课程 <span aria-hidden="true">→</span></Link>
          </article>
          {guidedPractices.filter((practice) => practice.level === "beginner").map((practice) => <PracticeCard key={practice.slug} practice={practice} />)}
        </div>
        <div className="paths-camp-banner">
          <div>
            <p className="paths-camp-eyebrow">进阶推荐 · ¥2,980</p>
            <h3>WorkBuddy 3 天 AI 办公实战营</h3>
            <p>3 天全封闭实战，每天 10 小时连续训练。金牌讲师带练，15 个模板和 10 份核对清单学完带走。</p>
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
        <div className="container professional-poster-area">
          <p className="professional-poster-eyebrow">HoBel AI Academy · 专业级课程总览</p>
          <div className="professional-overview">
            <figure className="professional-overview-poster">
              <a href="#professional-subcourses" aria-label="从课程体系总览前往各方向课程海报">
                <Image src="/images/professional-courses/overview.webp" alt="AI Infra 专业级课程体系总览：推理、平台、训练和项目进阶四个方向" width={941} height={1672} sizes="(max-width: 760px) 86vw, 360px" />
              </a>
              <figcaption>先看专业级课程地图，再按方向选课</figcaption>
            </figure>
            <div className="professional-overview-copy">
              <h3>六门课程，三条工程路线。</h3>
              <p>从推理优化、GPU 平台与分布式训练，到作品交付和工程研究。每门课有独立先修要求，可以按当前经验和目标选择。</p>
              <nav className="professional-route-list" aria-label="专业级课程方向">
                {professionalTracks.map((track) => (
                  <a href={`#${track.id}`} className="professional-route" key={track.id}>
                    <span>方向 {track.number}</span>
                    <strong>{track.title}</strong>
                    <small>{track.route}</small>
                  </a>
                ))}
              </nav>
              <p className="professional-route-note">课程方向可选，不要求按同一顺序全部修读。进入课程详情查看先修要求与适合对象。</p>
            </div>
          </div>

          <div className="professional-subcourses" id="professional-subcourses">
            <div className="professional-subcourses-heading">
              <p className="professional-poster-eyebrow">分课程海报 · 逐门了解</p>
              <h3>先选方向，再看每门课具体练什么。</h3>
            </div>
            {professionalTracks.map((track) => (
              <section className="professional-track" id={track.id} key={track.id} aria-labelledby={`${track.id}-title`}>
                <header className="professional-track-heading">
                  <span>方向 {track.number}</span>
                  <div>
                    <h4 id={`${track.id}-title`}>{track.title}</h4>
                    <p>{track.summary}</p>
                  </div>
                </header>
                <div className="professional-course-grid">
                  {track.courses.map(({ sku, poster }) => {
                    const course = programs.find((item) => item.sku === sku)!;
                    return (
                      <article className="professional-course-poster" key={sku}>
                        <Link className="professional-course-image" href={`/courses/${course.slug}`} aria-label={`查看${course.title}课程详情`}>
                          <Image src={`/images/professional-courses/${poster}`} alt={`${course.title}课程介绍海报`} width={941} height={1672} sizes="(max-width: 650px) 110px, (max-width: 1100px) 150px, 190px" />
                        </Link>
                        <div className="professional-course-copy">
                          <p className="professional-course-index">HoBel Professional · {track.number}</p>
                          <h5><Link href={`/courses/${course.slug}`}>{course.title}</Link></h5>
                          <p>{course.subtitle}</p>
                          <Link className="professional-course-link" href={`/courses/${course.slug}`}>查看课程与先修要求 <span aria-hidden="true">→</span></Link>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </div>
        <div className="container professional-catalog-intro">
          <h3>需要进一步比较？</h3>
          <p>继续筛选课程难度、先修要求和价格，或将课程加入对比。</p>
        </div>
        <Catalog programs={programs} />
      </section>
    </div>
  );
}
