import { Suspense } from "react";
import Link from "next/link";
import { Catalog, CatalogFallback } from "@/app/components/catalog";
import { CoursePoster } from "@/app/components/course-poster";
import { WorkExamples } from "@/app/components/course-system";
import { TeachingEdge } from "@/app/components/teaching-edge";
import { architectureLayers } from "@/lib/architecture";
import { directoryEntries, directoryFormats, plannedDirectory } from "@/lib/course-directory";
import { courseMaps } from "@/lib/course-posters";
import { levelLabels } from "@/lib/course-product";
import { courseHref, curriculumStages } from "@/lib/curriculum";
import { learningPaths } from "@/lib/learning-paths";

const guides = [
    {
        id: "beginner",
        topics: "办公、内容创作、数据决策、AI 编程入门、个人品牌",
        desc: "适合零基础。可以先做免费跟练，再任选一个方向完成第一次交付。",
    },
    {
        id: "applied",
        topics: "数据分析、流程自动化、汇报 PPT、商务写作、智能体",
        desc: "适合已经会使用 AI 助手的人。沿工作场景练完整流程，提交项目和复核清单。",
    },
    {
        id: "professional",
        topics: "知识库应用、推理优化、算力平台、分布式训练与作品集",
        desc: "先核对先修和实验环境，再选择独立技术方向。项目提交运行结果与复现记录。",
    },
] as const;

const engineeringRoutes = [
    { id: "professional-inference", title: "推理服务", detail: "从单卡基线与优化走向容量、可靠性和生产上线。", courses: ["p1", "p2"] },
    { id: "professional-platform-training", title: "算力平台与训练", detail: "根据岗位选择资源调度、分布式训练或流水线恢复。", courses: ["p3", "p4"] },
    { id: "professional-projects", title: "应用交付与项目进阶", detail: "从知识库应用开始，按经验进到可复现的作品集或工程研究。", courses: ["rag", "u3", "u4"] },
];

const layers = [
    ...architectureLayers.map(({ id, title }) => ({ id, label: title })),
    { id: "preparation", label: "先修与选课" },
    { id: "resources", label: "资料与企业服务" },
];
const difficulties = Object.entries(levelLabels).map(([id, label]) => ({ id, label }));

export const metadata = {
    title: "课程目录｜按工作任务与工程方向选课",
    description: "搜索 HoBel 的入门、应用和专业级课程。按任务、先修和交付成果选课，查看公开样课、项目验收和实验环境。",
};

export default function CoursesPage() {
    return (
        <div className="ax-page paths-catalog hb-courses">
            <header className="hb-brand-stage">
                <div className="container hb-directory-heading">
                    <h1>找到适合当前任务的课</h1>
                    <p>从办公提效、岗位项目到 AI 工程。先看学完会做什么，再对照先修和样课选择。</p>
                    <nav className="hb-heading-links" aria-label="课程目录导航">
                        <a href="#course-directory">全部课程</a>
                        <a href="#course-paths">三级学习路线</a>
                        <a href="#samples">公开样课</a>
                        <Link href="/course-materials">课程海报</Link>
                    </nav>
                </div>
            </header>

            <section className="container hb-section hb-catalog-section" id="course-directory" aria-labelledby="hb-directory-title">
                <h2 id="hb-directory-title" className="sr-only">课程目录</h2>
                <Suspense fallback={<CatalogFallback entries={directoryEntries} formats={directoryFormats} />}>
                    <Catalog entries={directoryEntries} formats={directoryFormats} layers={layers} difficulties={difficulties} />
                </Suspense>
            </section>

            <section className="container hb-section" id="course-paths" aria-labelledby="hb-course-paths-title">
                <div className="hb-section-title">
                    <div><h2 id="hb-course-paths-title">从适合的一级开始</h2><p>三层各有独立成果。具备相应基础，可以直接进入应用项目或工程课。</p></div>
                    <Link href="/course-materials#course-maps" className="hb-text-link">下载课程地图 →</Link>
                </div>
                <div className="hb-guide-grid">
                    {guides.map((guide) => {
                        const level = learningPaths.find((item) => item.id === guide.id)!;
                        return (
                            <article className="hb-guide-card hb-map-card" id={guide.id} data-track={guide.id} key={guide.id}>
                                <div>
                                    <p className="hb-card-meta">{level.label}</p>
                                    <h3>{level.title}</h3>
                                    <p>{guide.desc}</p>
                                    <p><strong>可选方向</strong> {guide.topics}</p>
                                    <Link href={`/courses?track=${guide.id}#course-directory`} className="hb-text-link">查看{level.label}课程 →</Link>
                                </div>
                                <CoursePoster poster={courseMaps[guide.id]} sizes="(max-width: 720px) 100px, 124px" />
                            </article>
                        );
                    })}
                </div>
            </section>

            <WorkExamples />

            <section className="container hb-section" id="professional-subcourses" aria-labelledby="engineering-routes-title">
                <div className="hb-section-title">
                    <div><h2 id="engineering-routes-title">专业课选型与先修</h2><p>需要补基础时先看工程底座。已有项目经验，可以直接按岗位进入专修。</p></div>
                    <Link href="/curriculum" className="hb-text-link">查看六层工程地图 →</Link>
                </div>
                <div className="hb-system-grid">
                    {engineeringRoutes.map((route) => (
                        <article className="hb-directory-card" id={route.id} key={route.id} data-track="professional">
                            <h3>{route.title}</h3><p>{route.detail}</p>
                            <ul className="hb-link-list">
                                {route.courses.map((sku) => {
                                    const href = courseHref(sku);
                                    return <li key={sku}><Link className="hb-text-link" href={href}>{directoryEntries.find((entry) => entry.href === href)?.title} →</Link></li>;
                                })}
                            </ul>
                        </article>
                    ))}
                </div>
                <div className="hb-planned">
                    <h3>工程先修、进阶阶段与待上线课程</h3>
                    <div className="hb-stage-list">
                        {curriculumStages.map((stage) => (
                            <div key={stage.id} id={`stage-${stage.id}`}>
                                <h3>{stage.title}</h3><p>{stage.description}</p>
                                <ul className="hb-link-list">{stage.skus.map((sku) => {
                                    const href = courseHref(sku);
                                    return <li key={sku}><Link className="hb-text-link" href={href}>{directoryEntries.find((entry) => entry.href === href)?.title}</Link></li>;
                                })}</ul>
                            </div>
                        ))}
                        <div><h3>待上线</h3><ul className="hb-link-list">{plannedDirectory.map((entry) => <li key={entry.href}><Link className="hb-text-link" href={entry.href}>{entry.title}</Link><p>{entry.description}</p></li>)}</ul></div>
                    </div>
                </div>
            </section>
            <TeachingEdge />
        </div>
    );
}
