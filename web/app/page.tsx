import Link from "next/link";
import { ArchitectureCourseCard } from "./components/architecture";
import { FAQ } from "./components/academy";
import { CourseSystem, WorkExamples, getMeetingPractice } from "./components/course-system";
import { CampaignShowcase } from "./components/course-poster";
import { MeetingWorkSample } from "./components/meeting-work-sample";
import { PracticeBand } from "./components/practice-band";
import { InstructorStrip } from "./components/project-origin";
import { QuickDiagnosis } from "./components/quick-diagnosis";
import { ReviewQueue } from "./components/review-queue";
import { StudyAdvisor } from "./components/study-advisor";
import { TeachingEdge } from "./components/teaching-edge";
import { programs } from "@/lib/academy";

const engineeringSelections = ["rag", "p1", "p3", "p4"]
    .map((sku) => programs.find((program) => program.sku === sku)!);

export default function HomePage() {
    return (
        <div className="ax-page paths-home hb-home">
            <section className="hb-brand-stage" aria-labelledby="home-title">
                <div className="container paths-hero hb-hero">
                    <div className="paths-hero-copy">
                        <span className="hb-eyebrow">HoBel AI Academy</span>
                        <h1 id="home-title">从 AI 办公到<br />AI 工程实训</h1>
                        <p>从手边的任务开始，练习做出成品、核对结果，再把方法用到新的工作和工程项目里。</p>
                        <div className="paths-actions">
                            <Link href="#try-a-task" className="btn btn-primary">先试做一道样课 <span aria-hidden="true">→</span></Link>
                            <Link href="/courses" className="btn btn-ghost">浏览课程</Link>
                        </div>
                        <Link href="/teams" className="hb-text-link hb-hero-team">了解团队培训 <span aria-hidden="true">→</span></Link>
                    </div>
                    <MeetingWorkSample practice={getMeetingPractice()} />
                </div>
            </section>

            <section className="container hb-section hb-pathways" id="applied-projects" aria-labelledby="home-audience-title">
                <div className="hb-section-title"><div><h2 id="home-audience-title">按你想解决的问题选路线</h2></div></div>
                <div className="home-audience-grid">
                    <article className="home-audience-card home-audience-business">
                        <span>办公与业务岗位</span>
                        <h3>把日常任务做成可复用工作流</h3>
                        <p>从会议、文档、报表和内容入手。学会说明要求、核对事实和数据，再带走模板与复核清单。</p>
                        <div className="home-audience-actions">
                            <Link href="/courses#beginner" className="hb-text-link">从入门任务开始 →</Link>
                            <Link href="/courses?track=applied#course-directory" className="hb-text-link">按岗位选应用课 →</Link>
                        </div>
                    </article>
                    <article className="home-audience-card home-audience-engineering">
                        <span>开发者与工程团队</span>
                        <h3>把模型应用做成可验证的系统</h3>
                        <p>从 RAG、推理、算力平台或分布式训练选方向。用版本、实验记录和验收结果说明作品怎么运行。</p>
                        <div className="home-audience-actions">
                            <Link href="/courses?track=professional#course-directory" className="hb-text-link">筛选工程课程 →</Link>
                            <Link href="/curriculum" className="hb-text-link">查看六层工程地图 →</Link>
                        </div>
                    </article>
                </div>
            </section>

            <CourseSystem />
            <WorkExamples />
            <CampaignShowcase />
            <TeachingEdge />

            <section className="container hb-section" id="popular-courses" aria-labelledby="hb-engineering-title">
                <div className="hb-section-title">
                    <div><h2 id="hb-engineering-title">专业工程的四个选课方向</h2><p>知识库、推理、平台和训练可以分别学习。进入课程先看先修、设备和结业作品。</p></div>
                    <Link href="/curriculum" className="hb-text-link">查看专业学习顺序 →</Link>
                </div>
                <div className="ax-course-grid">
                    {engineeringSelections.map((program) => <ArchitectureCourseCard key={program.sku} program={program} />)}
                </div>
            </section>

            <section className="container hb-section" aria-labelledby="home-team-title">
                <div className="hb-team-callout">
                    <div>
                        <h2 id="home-team-title">团队培训从一个可验收的任务开始</h2>
                        <p>业务团队可以练一项岗位流程，技术团队可以做一次工程试点。先对齐材料、成果和验收，再确定授课、辅导与课后复测安排。</p>
                    </div>
                    <Link href="/teams" className="btn btn-primary">查看团队试点与验收表 →</Link>
                </div>
            </section>

            <StudyAdvisor />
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
