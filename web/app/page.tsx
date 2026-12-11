import Link from "next/link";
import Image from "next/image";
import { programs } from "@/lib/academy";
import { guidedPractices } from "@/lib/learning-paths";
import { ArchitectureCourseCard } from "./components/architecture";
import { LearningPathCards, MeetingWorkSample, PracticeCard } from "./components/learning-paths";
import { StudyAdvisor } from "./components/study-advisor";
import { InstructorStrip } from "./components/project-origin";
import { QuickDiagnosis } from "./components/quick-diagnosis";
import { ReviewQueue } from "./components/review-queue";
import { PracticeBand } from "./components/practice-band";
import { FAQ } from "./components/academy";
import { TeachingEdge } from "./components/teaching-edge";

const featuredPrograms = ["rag", "p1", "p4"].map((sku) => programs.find((program) => program.sku === sku)!);

export default function HomePage() {
  return (
    <div className="ax-page lp-home paths-home">
      <section className="container paths-hero">
        <div className="paths-hero-copy">
          <h1>从会用 AI，<br />到能交付项目。</h1>
          <p>用 WorkBuddy 完成第一个办公任务，练会可复用的工作流，再按方向学习 AI 工程。</p>
          <div className="paths-actions">
            <Link href="/workbuddy-camp" className="btn btn-primary">WorkBuddy 实战营 <span aria-hidden="true">→</span></Link>
            <Link href="#learning-levels" className="btn btn-ghost">查看三级课程</Link>
          </div>
        </div>
        <MeetingWorkSample />
      </section>

      <section className="container home-audience-paths" aria-labelledby="home-audience-title">
        <div className="home-audience-heading">
          <p className="professional-poster-eyebrow">选择适合自己的学习方式</p>
          <h2 id="home-audience-title">你想解决一个岗位问题，还是深入 AI 工程？</h2>
          <p>从真实任务开始，根据工作目标和技术基础进入不同的学习路径。</p>
        </div>
        <div className="home-audience-grid">
          <article className="home-audience-card home-audience-business">
            <span>企业团队 · 职场学习者</span>
            <h3>把 AI 用进日常工作流程</h3>
            <p>用办公、内容、数据和岗位实战练习，完成任务并检查结果，再沉淀可复用的模板与流程。</p>
            <ul>
              <li>适合业务岗位与团队培训</li>
              <li>零基础可从免费任务开始</li>
              <li>需要企业培训时，可先整理团队需求</li>
            </ul>
            <div className="home-audience-actions">
              <Link href="/courses#beginner" className="btn btn-primary">按岗位目标选课 <span aria-hidden="true">→</span></Link>
              <Link href="/about#contact" className="paths-link">了解团队培训咨询方式 ↗</Link>
            </div>
          </article>
          <article className="home-audience-card home-audience-engineering">
            <span>开发者 · AI 工程学习者</span>
            <h3>构建并验证 AI 工程项目</h3>
            <p>从先修和系统基础进入推理、算力平台或训练方向，通过实验、故障诊断与项目交付检验自己的方案。</p>
            <ul>
              <li>先读免费技术样课，确认内容深度</li>
              <li>选择推理、平台或训练主线</li>
              <li>课程先修和实训环境逐项说明</li>
            </ul>
            <div className="home-audience-actions">
              <Link href="/courses#professional" className="btn btn-primary">浏览工程课程 <span aria-hidden="true">→</span></Link>
              <Link href="/curriculum" className="paths-link">查看工程学习路线 ↗</Link>
            </div>
          </article>
        </div>
      </section>

      <section className="container home-beginner-feature" aria-labelledby="home-beginner-title">
        <div className="home-beginner-copy">
          <p className="professional-poster-eyebrow">入门级 · 线下 WorkBuddy 训战营</p>
          <h2 id="home-beginner-title">三天，从第一次使用 AI 到做出能复用的工作流程。</h2>
          <p>华为退休金牌讲师线下带练，连续三天、每天十小时。拿真实办公任务练习，现场核验成果，带走模板、检查清单和自己的工作流。</p>
          <div className="home-beginner-proof">
            <span><strong>30 小时</strong>连续实战</span>
            <span><strong>15 份</strong>课程模板</span>
            <span><strong>6 个月</strong>案例模板更新</span>
          </div>
          <div className="paths-actions">
            <Link href="/workbuddy-camp" className="btn btn-primary">查看训战营与真实课例 <span aria-hidden="true">→</span></Link>
            <Link href="/courses#beginner" className="btn btn-ghost">浏览入门课程</Link>
          </div>
        </div>
        <div className="home-beginner-posters">
          <Link href="/courses#beginner" className="home-beginner-poster home-beginner-poster-main" aria-label="查看 AI 入门级课程地图和五个学习方向">
            <Image src="/images/beginner-courses/overview.webp" alt="AI 入门课程地图：办公、内容创作、数据决策、编程和个人品牌" width={900} height={1599} sizes="(max-width: 700px) 42vw, 270px" />
          </Link>
          <Link href="/workbuddy-camp" className="home-beginner-poster home-beginner-poster-path" aria-label="查看 WorkBuddy 三天线下训战营">
            <Image src="/workbuddy-camp/hobel-campaign-01.webp" alt="WorkBuddy 三天全封闭线下训战营介绍海报" width={720} height={1279} sizes="(max-width: 700px) 38vw, 240px" />
          </Link>
        </div>
      </section>
      <TeachingEdge />
      <LearningPathCards />
      <StudyAdvisor />

      <section className="paths-band" id="applied-projects">
        <div className="container paths-section">
          <div className="paths-section-heading paths-heading-action">
            <div><h2>应用级项目</h2><p>选一个真实工作场景，从材料处理做到结果复核。</p></div>
            <Link href="/courses#applied" className="paths-link">查看应用级项目 →</Link>
          </div>
          <div className="paths-grid paths-grid-two">
            {guidedPractices.filter((practice) => practice.level === "applied").map((practice) => <PracticeCard key={practice.slug} practice={practice} />)}
          </div>
        </div>
      </section>

      <section className="container paths-section" id="popular-courses">
        <div className="paths-section-heading paths-heading-action">
          <div><h2>专业级 AI 工程课程</h2><p>按知识库应用、推理优化或分布式训练选方向，查看先修与项目要求。</p></div>
          <div className="paths-professional-links">
            <Link href="/courses#professional" className="paths-link">浏览专业级课程 →</Link>
            <Link href="/curriculum" className="paths-link">六层工程地图 →</Link>
          </div>
        </div>
        <div className="ax-course-grid">{featuredPrograms.map((program) => <ArchitectureCourseCard key={program.sku} program={program} />)}</div>
      </section>

      <PracticeBand />
      <div className="container jg-strip-wrap"><InstructorStrip /></div>
      <section className="container qd-wrap" id="quick-diagnosis">
        <div className="ax-section-title">
          <h2>专业级能力自测</h2>
          <Link href="/assessment" className="paths-link">完整能力测评 →</Link>
        </div>
        <div className="qd-grid"><QuickDiagnosis /><ReviewQueue /></div>
      </section>
      <FAQ />
    </div>
  );
}
