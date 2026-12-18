import Link from "next/link";
import { ConsultationBrief } from "@/app/components/consultation-brief";
import { supportHref } from "@/lib/support";
import { findProgram, previewHref } from "@/lib/academy";
import { practiceHref } from "@/lib/learning-paths";

const assetBase = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const steps = [
    { title: "课前约定", action: "确认团队目标、材料权限、工具环境和评审人。用一个短任务记录起点。", result: "一页试点计划与前测记录" },
    { title: "课中带练", action: "导师拆解任务，成员独立练习。按验收表评审并复交。", result: "阶段作品、反馈与待改项" },
    { title: "结课验收", action: "对照原始材料或测试记录，确认成品、版本及交接责任。", result: "可复用成果包与验收记录" },
    { title: "课后复测", action: "在约定日期换一组材料或问题复做，记录是否复用和下一步。", result: "复测结果与试点复盘" },
];

export const metadata = {
    title: "团队培训｜业务应用与 AI 工程试点",
    description: "按团队任务设计 HoBel 的业务应用或 AI 工程试点。查看交付样例、验收表、试点计划及咨询方式。",
};

export default function TeamsPage() {
    const email = process.env.ACADEMY_CONTACT_EMAIL?.trim();
    const wechat = process.env.ACADEMY_CONTACT_WECHAT?.trim();
    return (
        <div className="ax-page hb-teams">
            <header className="container hb-team-hero">
                <div>
                    <span className="hb-eyebrow">HoBel 企业培训</span>
                    <h1>为团队挑一项任务<br />用成果验收培训</h1>
                    <p>围绕一个真实流程或工程问题试点。课前约定范围，课中完成作品，课后换材料再做一次。</p>
                    <div className="hb-actions">
                        <Link href={supportHref("team", undefined, "team")} className="btn btn-primary">提交团队试点需求 →</Link>
                        <a href="#team-materials" className="btn btn-ghost">下载试点材料 ↓</a>
                    </div>
                </div>
                <aside className="hb-team-hero-panel" aria-labelledby="team-package-title">
                    <h2 id="team-package-title">试点可以交付什么</h2>
                    <ul>
                        <li><strong>一份作品</strong>可核对的岗位成品或可运行的工程样例</li>
                        <li><strong>一张验收表</strong>对回原始材料、计算或测试记录</li>
                        <li><strong>一套交接材料</strong>模板、版本、复做步骤和待解决问题</li>
                    </ul>
                </aside>
            </header>

            <section className="container hb-section" aria-labelledby="team-paths-title">
                <div className="hb-section-title"><h2 id="team-paths-title">按团队目标选试点</h2></div>
                <div className="home-audience-grid">
                    <article className="hb-directory-card" data-track="applied">
                        <p className="hb-card-meta">业务团队</p>
                        <h3>把销售周报做成可交接流程</h3>
                        <dl>
                            <div><dt>用什么练</dt><dd>模拟订单，或经授权脱敏的团队材料。</dd></div>
                            <div><dt>交什么</dt><dd>周报、统计口径、核对清单和复用说明。</dd></div>
                            <div className="hb-review-point"><dt>怎么验</dt><dd>从订单号复算金额，待收和退款单列。换一批订单仍能独立完成。</dd></div>
                        </dl>
                        <Link href={practiceHref("weekly-sales-report")} className="hb-text-link">体验销售周报样课 →</Link>
                    </article>
                    <article className="hb-directory-card" data-track="professional">
                        <p className="hb-card-meta">技术团队</p>
                        <h3>验证知识库问答的可靠性</h3>
                        <dl>
                            <div><dt>用什么练</dt><dd>一份已授权的文档库、有答案与无答案测试题。</dd></div>
                            <div><dt>交什么</dt><dd>可运行的问答原型、引用及拒答记录、复跑步骤。</dd></div>
                            <div className="hb-review-point"><dt>怎么验</dt><dd>逐题复核引用，并用保留的题目与版本记录复跑。</dd></div>
                        </dl>
                        <Link href={previewHref(findProgram("rag-production")!)} className="hb-text-link">试读知识库问答样课 →</Link>
                    </article>
                </div>
            </section>

            <section className="container hb-section" aria-labelledby="team-plan-title">
                <div className="hb-section-title"><h2 id="team-plan-title">从约定到复测</h2></div>
                <ol className="hb-team-steps">
                    {steps.map((step) => <li key={step.title}><h3>{step.title}</h3><p>{step.action}</p><strong>{step.result}</strong></li>)}
                </ol>
                <h3 className="hb-team-scope">报价前确认服务范围</h3>
                <dl className="hb-brief-grid hb-team-rights">
                    <div><dt>资料与访问</dt><dd>课程和工具包范围、访问期限、学员人数与实验环境。</dd></div>
                    <div><dt>带练与评审</dt><dd>上课形式、课时、答疑、作品评审轮次和通过依据。</dd></div>
                    <div><dt>交接与复盘</dt><dd>汇总范围、资料权限、课后复测及双方负责人。</dd></div>
                </dl>
            </section>

            <section className="container hb-section" id="team-materials" aria-labelledby="team-materials-title">
                <div className="hb-section-title"><div><h2 id="team-materials-title">拿去内部讨论的材料</h2><p>以下是培训演示与可填写模板。</p></div></div>
                <div className="hb-system-grid">
                    <article className="hb-directory-card"><h3>试点计划模板</h3><p>写清任务、参与者、资料权限、培训安排、验收人和复测日期。</p><a className="hb-text-link" href={`${assetBase}/downloads/team-pilot-plan.txt`} download>下载试点计划（TXT）↓</a></article>
                    <article className="hb-directory-card"><h3>成果验收表</h3><p>包含业务与工程两类检查项，以及证据、通过状态与整改字段。</p><a className="hb-text-link" href={`${assetBase}/downloads/team-pilot-review.csv`} download>下载验收表（CSV）↓</a></article>
                    <article className="hb-directory-card"><h3>已填写的成果示例</h3><p>用模拟数据看一条销售合计和一组知识库问答如何被复核。</p><a className="hb-text-link" href={`${assetBase}/downloads/team-pilot-example.txt`} download>下载成果示例（TXT）↓</a></article>
                </div>
            </section>

            <section className="container hb-section" id="team-contact" aria-labelledby="team-contact-title">
                <div className="hb-section-title"><h2 id="team-contact-title">发起团队培训沟通</h2></div>
                {(email || wechat) && <p className="hb-contact-links">{email && <a className="hb-text-link" href={`mailto:${email}`}>{email}</a>}{wechat && <span>微信 {wechat}</span>}</p>}
                <ConsultationBrief email={email} variant="team" />
            </section>
        </div>
    );
}
