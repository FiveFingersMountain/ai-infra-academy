import Link from "next/link";
import { findProgram, previewHref } from "@/lib/academy";
import { courseMaps } from "@/lib/course-posters";
import { guidedPractices, learningPaths, practiceHref } from "@/lib/learning-paths";
import { CoursePoster } from "./course-poster";

const examples = [
    {
        level: "入门练习",
        id: "beginner",
        title: "把日常工作写成一份周报",
        input: "本周回访、报价模板和下周计划",
        output: "按已完成、待确认、下周计划分栏的周报",
        check: "用原始记录逐条核对数字和审批状态。",
        href: practiceHref("first-ai-task"),
    },
    {
        level: "应用项目",
        id: "applied",
        title: "从销售明细做可核对的周报",
        input: "四笔订单的金额和收款状态",
        output: "带统计口径和异常说明的销售周报",
        check: "只汇总已收款订单，每个数字都能追到订单号。",
        href: practiceHref("weekly-sales-report"),
    },
    {
        level: "工程实训",
        id: "professional",
        title: "验证知识库问答的引用与拒答",
        input: "有版本的文档与有答案、无答案的测试题",
        output: "带引用和拒答的问答原型及逐题评测记录",
        check: "对照原文复核引用，换一批问题复跑评测。",
        href: previewHref(findProgram("rag-production")!),
    },
];

export function CourseSystem() {
    return (
        <section className="container hb-section" id="learning-levels" aria-labelledby="hb-system-title">
            <div className="hb-section-title">
                <div><h2 id="hb-system-title">三层课程，各有一个交付目标</h2><p>按当前能力选起点。需要补先修时，照课程要求准备，再进入相应任务。</p></div>
                <Link href="/course-materials#course-maps" className="hb-text-link">看大图和下载课程地图 →</Link>
            </div>
            <div className="hb-system-grid">
                {learningPaths.map((level) => (
                    <article className="hb-directory-card hb-system-level hb-map-card" data-track={level.id} key={level.id}>
                        <div className="hb-map-description">
                            <p className="hb-card-meta">{level.label}</p>
                            <h3>{level.title}</h3>
                            <p>{level.audience}</p>
                            <dl><div><dt>学完能交</dt><dd>{level.outcome}</dd></div></dl>
                            <Link href={`/courses?track=${level.id}#course-directory`} className="hb-text-link">{level.action} →</Link>
                        </div>
                        <CoursePoster poster={courseMaps[level.id]} sizes="(max-width: 720px) 100px, 124px" />
                    </article>
                ))}
            </div>
            <div className="hb-system-process">
                <h3>三层课程共用的练习方法</h3>
                <ol>
                    <li><strong>读任务</strong><span>确认用途、原始材料和要求</span></li>
                    <li><strong>做成品</strong><span>按工作流程交出可检查的结果</span></li>
                    <li><strong>核对证据</strong><span>查原句、复算数据或复现实验</span></li>
                    <li><strong>换材料复做</strong><span>用同一标准检验自己能否独立完成</span></li>
                </ol>
            </div>
        </section>
    );
}

export function WorkExamples() {
    return (
        <section className="container hb-section" id="samples" aria-labelledby="hb-examples-title">
            <div className="hb-section-title">
                <div><h2 id="hb-examples-title">先看作品怎么验，再决定学哪门</h2><p>以下是公开练习和课程项目样例。</p></div>
                <Link className="hb-text-link" href="/projects">查看项目交付与验收标准 →</Link>
            </div>
            <div className="hb-system-grid">
                {examples.map((example) => (
                    <article className="hb-directory-card hb-example" data-track={example.id} key={example.id}>
                        <p className="hb-card-meta">{example.level}</p>
                        <h3>{example.title}</h3>
                        <dl>
                            <div><dt>原始材料</dt><dd>{example.input}</dd></div>
                            <div><dt>交付成品</dt><dd>{example.output}</dd></div>
                            <div className="hb-review-point"><dt>验收依据</dt><dd>{example.check}</dd></div>
                        </dl>
                        <Link className="hb-text-link" href={example.href}>打开样课 <span className="sr-only"> · {example.title}</span> →</Link>
                    </article>
                ))}
            </div>
        </section>
    );
}

export function getMeetingPractice() {
    return guidedPractices.find((practice) => practice.slug === "meeting-actions")!;
}
