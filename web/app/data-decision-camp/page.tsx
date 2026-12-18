import { supportHref } from "@/lib/support";
import { CourseBrief } from "@/app/components/course-brief";
import { beginnerCamps } from "@/lib/course-directory";
import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import "./camp.css";
import campModules from "@/content/data-decision/camp-modules.json";

export const metadata: Metadata = {
  title: "AI 数据决策训战营｜3 天让数据替你做决策",
  description:
    "华为退休金牌讲师带练，零基础从真实业务数据出发，3 天练会 AI 数据分析工作流、质量验证和汇报方法，带走模板与分析框架。",
};

const lessonSlugs = [
  ["data-mindset", "data-cleaning", "data-quality"],
  ["customer-analysis", "sales-funnel", "ops-dashboard"],
  ["data-insights", "data-visualization", "data-report", "capstone-project"],
];

const preAssessment = [
  { q: "你的工作涉及数据分析或业务决策吗？", yes: "这门课正是为你设计", no: "即使不直接做分析，了解数据思维也有价值" },
  { q: "你经常面对一堆数据却不知道怎么得出结论？", yes: "课程核心就是教你从数据到结论", no: "说明你已经有不错的分析能力了" },
  { q: "你的汇报 PPT 是否总被老板说「所以呢」？", yes: "Day 3 专门训练数据汇报和讲故事", no: "恭喜你，已经能讲好数据故事了" },
  { q: "你想学会用数据推动决策，而不是靠感觉？", yes: "3 天练出数据驱动决策的方法", no: "如果你更想做内容创作，看看内容营" },
  { q: "你希望建立一套可复用的数据分析框架？", yes: "课程最终产物就是可复用的分析框架", no: "你可能更适合入门级课程" },
];

const painPoints = [
  {
    icon: "🎲",
    title: "拍脑袋做决定",
    body: "老板问你数据，你说「感觉这个月还行」，被怼得说不出话。",
  },
  {
    icon: "🧹",
    title: "数据一团糟",
    body: "Excel 表里格式不统一、空值乱码，光清洗就要半天。",
  },
  {
    icon: "📊",
    title: "数字不会说话",
    body: "做了一堆图表，老板看完问「所以呢？」——你不知道怎么从数据讲到结论。",
  },
  {
    icon: "😰",
    title: "汇报没底气",
    body: "季度汇报堆了一堆数字，但讲不出故事，更推动不了决策。",
  },
];

const diffRows = [
  ["从哪里开始", "先学统计学和 Excel 函数", "先拿一份真实业务数据，边分析边学"],
  ["课堂怎么学", "看演示、记公式", "讲师拆解 → 学员跟练 → 当场验收"],
  ["分析结果怎么用", "算完就交", "核数据、查逻辑、讲故事"],
  ["学完留下什么", "听过的公式", "分析模板、验证清单和数据看板"],
  ["以后怎么复用", "换个数据重新算", "把分析方法沉淀成可复用的决策框架"],
];

const learningPath = [
  { day: "01", title: "先清洗出一份干净数据", result: "数据清洗与质量验证", detail: "把脏数据变干净，建立验证习惯。" },
  { day: "02", title: "把业务场景吃透", result: "客户分析、销售漏斗、运营看板", detail: "练习三大核心业务场景的数据分析工作流。" },
  { day: "03", title: "让数据推动决策", result: "洞察与汇报", detail: "从数据讲到结论，做成汇报 PPT。" },
];

const samplePreviews = [
  { label: "实战课例 01", title: "数据清洗，从脏表到干净表", image: "/data-decision-camp/data-cleaning-preview.webp", alt: "AI 数据决策数据清洗实战课程页面预览", detail: "统一格式 → 补缺失值 → 去重 → 验证" },
  { label: "实战课例 02", title: "销售漏斗，找到卡在哪一步", image: "/data-decision-camp/sales-funnel-preview.webp", alt: "AI 数据决策销售漏斗实战课程页面预览", detail: "转化分析 → 异常标记 → 改进建议" },
  { label: "实战课例 03", title: "数据汇报，让老板听懂", image: "/data-decision-camp/data-report-preview.webp", alt: "AI 数据决策数据汇报实战课程页面预览", detail: "数据洞察 → 可视化 → 5 页 PPT" },
];

const faqs = [
  {
    q: "我不会 Excel 公式，能学吗？",
    a: "可以。课程用 AI 帮你写公式和做计算，你只需要会描述想要什么。",
  },
  {
    q: "学完能带走什么？",
    a: "15 个模板、10 份验证清单。包括数据清洗模板、客户跟进表、漏斗分析框架、数据看板模板等。",
  },
  {
    q: "和其他数据分析课有什么区别？",
    a: "大多数课程教工具和公式。这门课从业务场景倒推，每个场景配三件套：分析模板 + 验证清单 + 常见错误库。学完带走的不是笔记，是可以直接复用的决策资产。",
  },
  {
    q: "课程怎么上？",
    a: "线下全封闭训练，连续 3 天、每天 10 小时。讲师现场拆解和示范，学员当场动手练。",
  },
  {
    q: "课程结束后还能获得支持吗？",
    a: "6 个月内免费获取新增模板和案例更新。同时加入校友社群。",
  },
  {
    q: "如何退款？",
    a: "开课前 48 小时可全额退款。开课后不支持退款，但可转让名额。",
  },
];

export default function DataDecisionCampPage() {
  return (
    <div className="dd-page">
      {/* Hero */}
      <section className="dd-hero">
        <div className="container dd-hero-inner">
          <div className="dd-hero-copy">
            <p className="dd-eyebrow">线下集训 · 华为退休金牌讲师 · 3 天全封闭训战</p>
            <h1>
              3 天，让数据
              <br />
              <span>替你做决策。</span>
            </h1>
            <p className="dd-hero-sub">
              线下连续 30 小时沉浸训练。零基础也能跟上：讲师现场拆解，学员拿真实业务数据动手练，当面验收与复盘，练出一套自己的数据分析方法。
            </p>
            <div className="dd-hero-points" aria-label="课程特点">
              <span>华为退休金牌讲师全程带练</span>
              <span>全封闭连续训练，三天集中突破</span>
              <span>模板、分析框架、SOP 学完带走</span>
            </div>
            <div className="dd-hero-actions">
              <Link href="#pricing" className="btn btn-primary">
                查看课程与报名 →
              </Link>
              <Link href="#samples" className="btn btn-ghost">
                先看真实课例 ↓
              </Link>
              <a href="/downloads/beginner-kits/data-decision.zip" className="btn btn-ghost" download>
                下载课程实战工具包 ↓
              </a>
            </div>
            <dl className="dd-hero-stats">
              <div>
                <dt>30 小时</dt>
                <dd>沉浸式训战</dd>
              </div>
              <div>
                <dt>15 份</dt>
                <dd>可复用模板</dd>
              </div>
              <div>
                <dt>9 节</dt>
                <dd>实战课程</dd>
              </div>
              <div>
                <dt>6 个月</dt>
                <dd>持续更新</dd>
              </div>
            </dl>
          </div>

          <aside className="dd-hero-card">
              <div className="dd-card-header">带着任务来，带着流程走</div>
            <div className="dd-card-body">
              <p className="dd-card-label">任务</p>
              <div className="dd-card-code">
                任务：把这份 500 行销售数据整理成月度报表
              </div>
              <p className="dd-card-label">AI 返回</p>
              <div className="dd-card-code">
                清洗后数据 · 关键指标汇总 · 可视化图表
              </div>
              <p className="dd-card-label">你带走</p>
              <ul className="dd-card-checklist">
                <li>✓ 一套清楚、可复用的分析提示词</li>
                <li>✓ 一份检查数据质量的验证清单</li>
                <li>✓ 一条下次能照着走的分析流程</li>
              </ul>
            </div>
          </aside>
        </div>
      </section>
      <CourseBrief brief={beginnerCamps["data-decision-camp"]} />

      <section className="dd-section dd-brand-gallery" aria-labelledby="dd-brand-gallery-title">
        <div className="container">
          <div className="dd-section-heading">
            <p className="dd-overline">HoBel · 宏贝智创科技有限公司</p>
            <h2 id="dd-brand-gallery-title">先看懂这三天，再决定是否适合你。</h2>
            <p>线下全封闭实战、金牌讲师带练、从业务数据到可复用分析框架。</p>
          </div>
          <div className="dd-brand-gallery-grid">
            <figure className="dd-brand-poster">
              <Link href="#pricing" aria-label="查看 AI 数据决策训战营课程与报名信息">
                <Image src="/data-decision-camp/hobel-campaign-01.webp" alt="HoBel AI 数据决策训战营介绍：3 天全封闭实战，每天 10 小时，华为退休金牌讲师线下带练" width={720} height={1279} sizes="(max-width: 720px) 88vw, 380px" />
              </Link>
              <figcaption>3 天全封闭实战 · 每天 10 小时 · 讲师线下带练</figcaption>
            </figure>
            <figure className="dd-brand-poster">
              <Link href="#pricing" aria-label="查看三天成长路径与训战营报名信息">
                <Image src="/data-decision-camp/hobel-campaign-02.webp" alt="HoBel AI 数据决策训战营学习路径：从数据清洗到洞察汇报" width={720} height={1279} sizes="(max-width: 720px) 88vw, 380px" />
              </Link>
              <figcaption>从第一份干净数据，走到决策汇报</figcaption>
            </figure>
          </div>
        </div>
      </section>

      <section className="dd-section dd-samples" id="samples">
        <div className="container">
          <div className="dd-section-heading">
            <p className="dd-overline">先看真实课例</p>
            <h2>不是听完就算。每一课都有任务、步骤和验收。</h2>
            <p>以下预览来自课程讲义页面。点开就能读一段真实课程内容，先判断适不适合自己。</p>
          </div>
          <div className="dd-sample-grid">
            {samplePreviews.map((sample, index) => (
              <Link
                className="dd-sample-card"
                href={`/data-decision-camp/lessons/${["data-cleaning", "sales-funnel", "data-report"][index]}`}
                key={sample.label}
              >
                <div className="dd-sample-image-wrap">
                  <Image
                    src={sample.image}
                    alt={sample.alt}
                    fill
                    sizes="(max-width: 820px) 100vw, 33vw"
                    className="dd-sample-image"
                  />
                  <span className="dd-sample-open">打开课例 ↗</span>
                </div>
                <div className="dd-sample-copy">
                  <span>{sample.label}</span>
                  <h3>{sample.title}</h3>
                  <p>{sample.detail}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="dd-section dd-roadmap" id="roadmap">
        <div className="container">
          <div className="dd-section-heading">
            <p className="dd-overline">从零基础到独立复用</p>
            <h2>三天三步，学技能，也学怎么把活做成流程。</h2>
            <p>AI 不只是替你算几个数字。先从一份脏数据练起，再把稳定的方法留下来，逐步形成数据驱动决策的习惯。</p>
          </div>
          <ol className="dd-roadmap-grid">
            {learningPath.map((step) => (
              <li className="dd-roadmap-card" key={step.day}>
                <span className="dd-roadmap-day">DAY {step.day}</span>
                <h3>{step.title}</h3>
                <strong>{step.result}</strong>
                <p>{step.detail}</p>
              </li>
            ))}
          </ol>
          <p className="dd-roadmap-takeaway">最后留下的不是一堆公式笔记，而是你能继续修改、继续使用的分析模板、验证清单、数据看板和决策框架。</p>
        </div>
      </section>

      {/* Pain Points */}
      <section className="dd-section dd-pain">
        <div className="container">
          <div className="dd-section-heading">
            <p className="dd-overline">先对号入座</p>
            <h2>如果这些事让你头疼，这门课就从这里开始。</h2>
          </div>
          <div className="dd-pain-grid">
            {painPoints.map((p) => (
              <article className="dd-pain-card" key={p.title}>
                <span className="dd-pain-icon" aria-hidden="true">
                  {p.icon}
                </span>
                <h3>{p.title}</h3>
                <p>{p.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Pre-Assessment */}
      <section className="dd-section camp-assessment">
        <div className="container">
          <h2>📋 学前自测：这门课适合你吗？</h2>
          <p className="assessment-desc">回答以下 5 个问题，有 3 个以上选「是」就说明这门课正是你需要的。</p>
          <div className="assessment-grid">
            {preAssessment.map((item, i) => (
              <div key={i} className="assessment-card">
                <div className="assessment-q">{i + 1}. {item.q}</div>
                <div className="assessment-answers">
                  <span className="assessment-yes">✅ {item.yes}</span>
                  <span className="assessment-no">❌ {item.no}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Our Difference */}
      <section className="dd-section dd-diff">
        <div className="container">
          <div className="dd-section-heading">
            <p className="dd-overline">我们的做法不一样</p>
            <h2>从会用 AI 做计算，到会设计自己的数据分析流程。</h2>
          </div>
          <div className="dd-diff-table-wrap">
            <table className="dd-diff-table">
              <caption>AI 数据决策训战营与其他数据分析课程的区别</caption>
              <thead>
                <tr>
                  <th scope="col">维度</th>
                  <th scope="col">大多数课程</th>
                  <th scope="col">AI 数据决策训战营</th>
                </tr>
              </thead>
              <tbody>
                {diffRows.map((row) => (
                  <tr key={row[0]}>
                    <th scope="row">{row[0]}</th>
                    <td>{row[1]}</td>
                    <td>{row[2]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Curriculum */}
      <section className="dd-section dd-curriculum" id="curriculum">
        <div className="container">
          <div className="dd-section-heading">
            <p className="dd-overline">3 天课程安排</p>
            <h2>每天 10 小时，连续三天沉浸实战。</h2>
            <p>不是听课打卡。讲师拆解与示范、学员动手练、现场验收和复盘，围绕真实业务数据把方法练熟。</p>
          </div>
          <div className="dd-days">
            {campModules.modules.map((day, dayIndex) => (
              <article
                className={`dd-day-card dd-day-${dayIndex + 1}`}
                key={day.day}
              >
                <header className="dd-day-header">
                  <span className="dd-day-label">Day {dayIndex + 1}</span>
                  <h3>{day.title}</h3>
                  <p>{day.duration}</p>
                </header>
                <ul className="dd-day-modules">
                  {day.modules.map((mod, modIndex) => {
                    const slug = lessonSlugs[dayIndex]?.[modIndex];
                    const body = (
                      <>
                        <h4>{mod.name}</h4>
                        <p>{mod.desc}</p>
                        <p className="dd-takeaway">
                          带走：{mod.takeaway}
                        </p>
                      </>
                    );
                    return (
                      <li key={mod.name}>
                        {slug ? (
                          <Link
                            href={`/data-decision-camp/lessons/${slug}`}
                            className="dd-lesson-link"
                          >
                            {body}
                          </Link>
                        ) : (
                          body
                        )}
                      </li>
                    );
                  })}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Deliverables */}
      <section className="dd-section dd-deliverables">
        <div className="container">
          <div className="dd-section-heading">
            <p className="dd-overline">学完带走什么</p>
            <h2>15 个可复用的分析模板。</h2>
            <p>每一个都配验证清单和常见错误库，不是纸面笔记，是拿来就能用的决策资产。</p>
          </div>
          <div className="dd-deliverable-grid">
            {campModules.deliverables.map((item, index) => (
              <div className="dd-deliverable-item" key={item.name}>
                <span className="dd-deliverable-num">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <strong>{item.name}</strong>
                  <span className="dd-deliverable-cat">{item.category}</span>
                </div>
              </div>
            ))}
          </div>
          <p className="dd-footnote">
            模板随课程开放，报名后即可查看全部模板详情与替换指南。
          </p>
        </div>
      </section>

      {/* Pricing */}
      <section className="dd-section dd-pricing" id="pricing">
        <div className="container">
          <div className="dd-section-heading">
            <p className="dd-overline">选择适合你的版本</p>
            <h2>个人自用，还是团队一起学？</h2>
          </div>
          <div className="dd-pricing-grid">
            <article className="dd-price-card">
              <h3>个人版</h3>
              <p className="dd-price-note">适合业务分析师、运营、产品经理</p>
              <p className="dd-price-amount">
                <strong>¥2,980</strong>
              </p>
              <p className="dd-price-original">原价 ¥3,980</p>
              <ul className="dd-price-features">
                <li>3 天全封闭实战训练（每天 10 小时，9 个核心模块）</li>
                <li>15 个可复用模板</li>
                <li>10 份验证清单</li>
                <li>常见错误库（30+ 条）</li>
                <li>作业批改与反馈</li>
                <li>6 个月模板更新</li>
                <li>校友答疑社群</li>
              </ul>
              <Link href={supportHref("enrollment", "data-decision-camp", "personal")} className="btn btn-primary dd-price-cta">
                咨询个人班期 →
              </Link>
            </article>

            <article className="dd-price-card dd-price-featured">
              <span className="dd-price-badge">推荐</span>
              <h3>团队版</h3>
              <p className="dd-price-note">适合数据团队负责人、企业管理层</p>
              <p className="dd-price-amount">
                <strong>¥15,000</strong>
                <span className="dd-price-unit"> / 10 人</span>
              </p>
              <ul className="dd-price-features">
                <li>个人版全部内容</li>
                <li>团队复制指南（管理者手册）</li>
                <li>1 次定制场景需求沟通</li>
                <li>团队专属答疑（1 小时）</li>
                <li>团队进度看板</li>
                <li>6 个月模板更新</li>
              </ul>
              <Link href={supportHref("team", "data-decision-camp", "team")} className="btn btn-primary dd-price-cta">
                咨询团队版 →
              </Link>
            </article>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="dd-section dd-faq">
        <div className="container">
          <div className="dd-section-heading">
            <p className="dd-overline">常见问题</p>
            <h2>报名前，先看这几个问题。</h2>
          </div>
          <div className="dd-faq-list">
            {faqs.map((f) => (
              <details className="dd-faq-item" key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="dd-section dd-final-cta">
        <div className="container dd-final-inner">
          <h2>30 小时后，带走你的第一套数据分析决策系统。</h2>
          <p>
            从第一份干净数据开始，到一套能反复用的个人数据分析系统。讲师全程带练、练习现场验收，报名后当天可看课程大纲。
          </p>
          <div className="dd-final-actions">
            <Link href="#pricing" className="btn btn-primary">
              查看班期与报名 →
            </Link>
            <Link href="/courses#beginner" className="btn btn-ghost">
              查看入门级课程 →
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
