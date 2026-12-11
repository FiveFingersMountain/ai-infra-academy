import Link from "next/link";
import Image from "next/image";
import { Catalog } from "../components/catalog";
import { PracticeCard } from "../components/learning-paths";
import { programs } from "@/lib/academy";
import { guidedPractices, learningPaths } from "@/lib/learning-paths";
import { TeachingEdge } from "@/app/components/teaching-edge";

const professionalTracks = [
  {
    id: "professional-inference",
    number: "01",
    title: "推理工程",
    summary: "先用实验找到有效优化，再把服务扩展为多卡、多租户的生产系统。",
    route: "大模型推理加速 → 大模型服务上线",
    courses: [
      { sku: "p1", poster: "inference-optimization.webp", w: 900, h: 1599 },
      { sku: "p2", poster: "production-inference.webp", w: 900, h: 1599 },
    ],
  },
  {
    id: "professional-platform-training",
    number: "02",
    title: "算力平台与训练",
    summary: "面向 GPU 资源调度、分布式训练、故障恢复与后训练流水线。",
    route: "GPU 与昇腾实战 · 大模型训练实战",
    courses: [
      { sku: "p3", poster: "gpu-platform.webp", w: 900, h: 1599 },
      { sku: "p4", poster: "distributed-training.webp", w: 900, h: 1200 },
    ],
  },
  {
    id: "professional-projects",
    number: "03",
    title: "项目交付与研究进阶",
    summary: "把知识落到可复查的工程作品，再围绕真实问题完成研究式交付。",
    route: "AI 项目实战 → AI 性能研究",
    courses: [
      { sku: "u3", poster: "portfolio-camp.webp", w: 900, h: 1200 },
      { sku: "u4", poster: "engineering-research.webp", w: 900, h: 1599 },
    ],
  },
];

const intermediateCourses = [
  { slug: "workbuddy-analytics", title: "数据分析实战", outcome: "从原始表格走到可核对的业务结论", poster: "wb-analytics.webp", accent: "analytics", w: 900, h: 1599 },
  { slug: "workbuddy-automation", title: "自动化工作流", outcome: "把重复任务整理成可复用流程", poster: "wb-automation.webp", accent: "automation", w: 900, h: 1350 },
  { slug: "workbuddy-ppt", title: "汇报 PPT 高手", outcome: "从听众和结论出发完成汇报", poster: "wb-ppt.webp", accent: "presentation", w: 900, h: 1200 },
  { slug: "workbuddy-writing", title: "商务写作进阶", outcome: "把零散信息组织成专业文档", poster: "wb-writing.webp", accent: "writing", w: 900, h: 1599 },
  { slug: "workbuddy-agents", title: "智能体搭建", outcome: "把经验沉淀为可复用 AI 助手", poster: "wb-agents.webp", accent: "agents", w: 900, h: 1599 },
];

const beginnerCourses = [
  { slug: "workbuddy-camp", title: "WorkBuddy 办公入门", outcome: "用 AI 做好周报、文档、表格与汇报", poster: "workbuddy-basics.webp", accent: "office", w: 900, h: 1599 },
  { slug: "content-creator-camp", title: "AI 内容创作训战营", outcome: "从选题、文案到短视频内容 SOP", poster: "content-creator.webp", accent: "creator", w: 900, h: 1200 },
  { slug: "data-decision-camp", title: "AI 数据决策训战营", outcome: "从业务表格走到核验过的决策汇报", poster: "data-decision.webp", accent: "decision", w: 900, h: 1200 },
  { slug: "code-starter-camp", title: "AI 编程入门训战营", outcome: "做出个人网站、自动化脚本和小工具", poster: "code-starter.webp", accent: "coding", w: 900, h: 1200 },
  { slug: "personal-brand-camp", title: "AI 个人品牌训战营", outcome: "从专业定位到内容矩阵和获客路径", poster: "personal-brand.webp", accent: "brand", w: 900, h: 1599 },
];

export const metadata = {
  title: "按入门、应用和专业级选课",
  description: "从 WorkBuddy 办公入门、岗位实战，到 AI Infra 专业工程课程，按真实任务、可复用成果和工程路线选择学习路径。",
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
        <div className="paths-catalog-promise">
          <strong>把 AI 从“会用”，练到“能交付、会核验、可复用”。</strong>
          <span>从真实任务出发，按你的目标选择办公入门、岗位应用或专业工程路线。</span>
        </div>
      </header>
      <TeachingEdge />

      <section className="container paths-section" id="beginner" aria-labelledby="beginner-title">
        <div className="paths-section-heading">
          <h2 id="beginner-title">入门级</h2>
          <p>没有编程基础也能开始，从写清一个请求到独立完成第一个办公任务。</p>
        </div>
        <div className="beginner-course-map">
          <div className="beginner-course-map-poster">
            <Image src="/images/beginner-courses/overview.webp" alt="AI 入门级课程地图：WorkBuddy 办公、内容创作、数据决策、编程入门与个人品牌五个方向" width={900} height={1599} sizes="(max-width: 760px) 88vw, 300px" />
          </div>
          <div className="beginner-course-map-copy">
            <p className="professional-poster-eyebrow">零基础 · 按工作目标选方向</p>
            <h3>第一次学 AI，从完成一件真实任务开始。</h3>
            <p>不需要 AI 或编程基础。先选你最想解决的事：做好日常办公、持续创作内容、用数据支持决策、制作小工具，或搭建个人品牌。</p>
            <div className="beginner-course-map-tags"><span>华为退休金牌讲师带练</span><span>3 天线下实战</span><span>边学边做出成果</span></div>
            <p className="beginner-course-map-note">五个方向各自独立，按目标报名；训战营的具体安排和成果以对应课程页为准。</p>
          </div>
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

        <div className="paths-section-heading" style={{ marginTop: "3rem" }}>
          <h3>五个方向，逐门看课程</h3>
          <p>从办公提效到编程、内容和品牌运营，点开海报查看课程安排、适合对象与可带走成果。</p>
        </div>
        <div className="beginner-course-grid" aria-label="入门级课程海报">
          {beginnerCourses.map((course, index) => (
            <article className={`beginner-course-card beginner-course-${course.accent}`} key={course.slug}>
              <Link className="beginner-course-poster" href={`/${course.slug}`} aria-label={`查看${course.title}`}>
                <Image src={`/images/beginner-courses/${course.poster}`} alt={`${course.title}课程宣传海报`} width={course.w} height={course.h} sizes="(max-width: 650px) 38vw, (max-width: 1000px) 28vw, 250px" />
              </Link>
              <div className="beginner-course-copy">
                <p>入门级训战 · 0{index + 1}</p>
                <h4><Link href={`/${course.slug}`}>{course.title}</Link></h4>
                <span>{course.outcome}</span>
                <Link className="professional-course-link" href={`/${course.slug}`}>了解课程 <span aria-hidden="true">→</span></Link>
              </div>
            </article>
          ))}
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
          <div className="wb-intermediate-intro">
            <div className="wb-intermediate-map">
              <Image src="/images/intermediate-courses/overview.webp" alt="WorkBuddy 应用级课程地图：数据分析、自动化、汇报 PPT、商务写作和智能体搭建" width={900} height={1599} sizes="(max-width: 760px) 88vw, 290px" />
            </div>
            <div className="wb-intermediate-copy">
              <p className="professional-poster-eyebrow">应用级 · WorkBuddy 岗位实战</p>
              <h3>五个高频工作目标，选一门练出成果。</h3>
              <p>面向已经会使用 AI 的职场人。围绕自己的工作任务，完成数据分析、自动化、汇报、写作或智能体搭建；把做通的方法整理成下次还能用的流程。</p>
              <div className="wb-intermediate-tags" aria-label="课程目标">
                <span>真实工作任务</span><span>分步骤练习</span><span>交付后自查</span><span>方法可复用</span>
              </div>
              <p className="wb-intermediate-note">适合运营、销售、管理支持及业务岗位；课程各有侧重，可按工作目标单独选择。</p>
            </div>
          </div>
          <div className="wb-intermediate-grid" aria-label="WorkBuddy 应用级实战课程">
            {intermediateCourses.map((course, index) => (
              <article className={`wb-intermediate-card wb-intermediate-${course.accent}`} key={course.slug}>
                <Link className="wb-intermediate-poster" href={`/${course.slug}`} aria-label={`查看${course.title}`}>
                  <Image src={`/images/intermediate-courses/${course.poster}`} alt={`${course.title}课程宣传海报`} width={course.w} height={course.h} sizes="(max-width: 650px) 38vw, (max-width: 1000px) 28vw, 250px" />
                </Link>
                <div className="wb-intermediate-card-copy">
                  <p>WorkBuddy 应用级实战 · 0{index + 1}</p>
                  <h4><Link href={`/${course.slug}`}>{course.title}</Link></h4>
                  <span>{course.outcome}</span>
                  <Link className="professional-course-link" href={`/${course.slug}`}>查看课程详情 <span aria-hidden="true">→</span></Link>
                </div>
              </article>
            ))}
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
                  {track.courses.map(({ sku, poster, w, h }) => {
                    const course = programs.find((item) => item.sku === sku)!;
                    return (
                      <article className="professional-course-poster" key={sku}>
                        <Link className="professional-course-image" href={`/courses/${course.slug}`} aria-label={`查看${course.title}课程详情`}>
                          <Image src={`/images/professional-courses/${poster}`} alt={`${course.title}课程介绍海报`} width={w} height={h} sizes="(max-width: 650px) 148px, (max-width: 1100px) 175px, 235px" />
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
