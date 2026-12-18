import { supportHref } from "@/lib/support";
import { CourseBrief } from "@/app/components/course-brief";
import { beginnerCamps } from "@/lib/course-directory";
import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import "./camp.css";
import campModules from "@/content/workbuddy-camp-modules.json";

export const metadata: Metadata = {
  title: "WorkBuddy AI 办公训战营｜3 天做出可复用的 AI 工作流",
  description:
    "华为退休金牌讲师带练，零基础从真实办公任务出发，3 天练会 WorkBuddy 工作流、质量验收和复用方法，带走提示词、模板与流程资料。",
};

const lessonSlugs = [
  ["competitive-analysis", "weekly-report", "quality-verification"],
  ["meeting-notes", "proposal-outline", "data-analysis"],
  ["workflow-map", "batch-generation", "template-library", "capstone-project"],
];

const painPoints = [
  {
    icon: "😩",
    title: "学了不会用",
    body: "课上演示很酷，回去面对自己的工作，还是不知道从哪开始。",
  },
  {
    icon: "🐌",
    title: "效率没提升",
    body: "用 AI 反而更慢了，要反复调整结果，不如自己写来得快。",
  },
  {
    icon: "🧩",
    title: "缺乏系统性",
    body: "零散学了很多技巧，工作里还是手动操作，没有可复用的模板。",
  },
  {
    icon: "😰",
    title: "质量不可控",
    body: "AI 生成的东西不敢直接用，怕出错被领导骂，不知道怎么检查。",
  },
];

const diffRows = [
  ["专家带练", "华为退休金牌讲师", "讲清工程方法，也带着学员现场做"],
  ["集中训练", "线下全封闭，连续 3 天、每天 10 小时", "讲师拆解 → 学员跟练 → 当场验收"],
  ["可带走成果", "15 个模板、10 份核对清单及流程资料", "围绕真实办公任务练习并形成自己的工作流"],
  ["课后延续", "6 个月内更新新增场景模板和案例", "加入校友社群交流，继续把方法用到工作里"],
];

const learningPath = [
  { day: "01", title: "先做成一件事", result: "周报与竞品分析", detail: "把任务说清楚，给足材料，让 WorkBuddy 先做出初稿。" },
  { day: "02", title: "把常见工作做稳", result: "纪要、方案与数据分析", detail: "练习高频办公场景，加入事实核对和交付检查。" },
  { day: "03", title: "让好方法能复用", result: "个人 AI 工作流", detail: "把步骤沉淀为模板、SOP 和个人 AI 工具箱。" },
];

const samplePreviews = [
  { label: "实战课例 01", title: "一份周报，从素材到交付", image: "/workbuddy-camp/weekly-report-preview.webp", alt: "WorkBuddy 周报实战课程页面预览", detail: "收集工作记录 → 生成结构化周报 → 对照日历验收" },
  { label: "实战课例 02", title: "会议纪要，落到行动清单", image: "/workbuddy-camp/meeting-notes-preview.webp", alt: "WorkBuddy 会议纪要实战课程页面预览", detail: "整理会议内容 → 提取负责人和期限 → 写跟进邮件" },
  { label: "实战课例 03", title: "AI 输出，先核验再提交", image: "/workbuddy-camp/quality-check-preview.webp", alt: "WorkBuddy AI 结果验收课程页面预览", detail: "核对事实、逻辑和完整性，把质量关留在人手里" },
];

const faqs = [
  {
    q: "我完全没用过 AI，能跟上吗？",
    a: "课程从零基础开始。Day 1 会带你完成第一个完整的 AI 工作流，不需要编程基础，会复制粘贴文字就能开始。",
  },
  {
    q: "学完能带走什么？",
    a: "课程资料包含 15 个模板、10 份核对清单和可复用的提示词与流程示例。你可以按自己的岗位替换材料、修改步骤，再用于相似任务。",
  },
  {
    q: "和其他 AI 课程有什么区别？",
    a: "大多数课程教工具功能或零散技巧。这门课从工作场景倒推，每个场景配三件套：提示词模板 + 验证清单 + 常见错误库。学完带走的不是笔记，是可以直接复用的工作资产。",
  },
  {
    q: "课程怎么上？",
    a: "线下全封闭训练，连续 3 天、每天 10 小时。讲师现场拆解和示范，学员当场动手练，练习反馈与阶段复盘贯穿全程。具体班期和地点以报名页面说明为准。",
  },
  {
    q: "课程结束后还能获得支持吗？",
    a: "购买后 6 个月内可免费获取新增场景模板和案例更新，并加入校友社群交流。当前服务以课程资料更新和社群交流为主。",
  },
  {
    q: "如何退款？",
    a: "开课前 48 小时可全额退款。开课后不支持退款，但可以把名额转让给其他人。具体规则以订单协议为准。",
  },
];

export default function WorkBuddyCampPage() {
  return (
    <div className="camp-page">
      {/* Hero */}
      <section className="camp-hero">
        <div className="container camp-hero-inner">
          <div className="camp-hero-copy">
            <p className="camp-eyebrow">线下集训 · 华为退休金牌讲师 · 3 天全封闭训战</p>
            <h1>
              3 天全封闭实战，
              <br />
              <span>每天 10 小时，练到会做。</span>
            </h1>
            <p className="camp-hero-sub">
              线下连续 30 小时沉浸训练。零基础也能跟上：讲师现场拆解，学员拿真实办公任务动手练，当面验收与复盘，练出一套自己的 AI 工作方法。
            </p>
            <div className="camp-hero-points" aria-label="课程特点">
              <span>华为退休金牌讲师线下带练</span>
              <span>30 小时连续训练，三天集中突破</span>
              <span>模板、核对清单和工作流带走复用</span>
              <span>6 个月新增模板与案例更新</span>
            </div>
            <div className="camp-hero-actions">
              <Link href="#pricing" className="btn btn-primary">
                查看课程与报名 →
              </Link>
              <Link href="#samples" className="btn btn-ghost">
                先看真实课例 ↓
              </Link>
              <a href="/downloads/beginner-kits/workbuddy.zip" className="btn btn-ghost" download>
                下载课程实战工具包 ↓
              </a>
            </div>
            <dl className="camp-hero-stats">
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

          <aside className="camp-hero-card">
              <div className="camp-card-header">带着任务来，带着流程走</div>
            <div className="camp-card-body">
              <p className="camp-card-label">任务</p>
              <div className="camp-card-code">
                任务：把本周零散记录整理成一份周报。
              </div>
              <p className="camp-card-label">AI 返回</p>
              <div className="camp-card-code">
                周报初稿 · 待补充信息 · 可核对的工作成果
              </div>
              <p className="camp-card-label">你带走</p>
              <ul className="camp-card-checklist">
                <li>✓ 一套清楚、可复用的任务提示词</li>
                <li>✓ 一份检查事实和完整性的清单</li>
                <li>✓ 一条下次能照着走的工作流程</li>
              </ul>
            </div>
          </aside>
        </div>
      </section>
      <CourseBrief brief={beginnerCamps["workbuddy-camp"]} />

      <section className="camp-section camp-brand-gallery" aria-labelledby="camp-brand-gallery-title">
        <div className="container">
          <div className="camp-section-heading">
            <p className="camp-overline">HoBel · 宏贝智创科技有限公司</p>
            <h2 id="camp-brand-gallery-title">先看懂这三天，再决定是否适合你。</h2>
            <p>线下全封闭实战、金牌讲师带练、从办公任务到可复用工作流。</p>
          </div>
          <div className="camp-brand-gallery-grid">
            <figure className="camp-brand-poster">
              <Link href="#pricing" aria-label="查看 WorkBuddy 训战营课程与报名信息">
                <Image src="/workbuddy-camp/hobel-campaign-01.webp" alt="HoBel WorkBuddy 训战营介绍：3 天全封闭实战，每天 10 小时，华为退休金牌讲师线下带练" width={720} height={1279} sizes="(max-width: 720px) 88vw, 380px" />
              </Link>
              <figcaption>3 天全封闭实战 · 每天 10 小时 · 讲师线下带练</figcaption>
            </figure>
            <figure className="camp-brand-poster">
              <Link href="#pricing" aria-label="查看三天成长路径与训战营报名信息">
                <Image src="/workbuddy-camp/hobel-campaign-02.webp" alt="HoBel WorkBuddy 训战营学习路径：从完成第一项任务到沉淀可复用工作流" width={720} height={1279} sizes="(max-width: 720px) 88vw, 380px" />
              </Link>
              <figcaption>从第一项任务，走到个人 AI 工作流</figcaption>
            </figure>
          </div>
        </div>
      </section>

      <section className="camp-section camp-samples" id="samples">
        <div className="container">
          <div className="camp-section-heading">
            <p className="camp-overline">先看真实课例</p>
            <h2>不是听完就算。每一课都有任务、步骤和验收。</h2>
            <p>以下预览来自课程讲义页面。点开就能读一段真实课程内容，先判断适不适合自己。</p>
          </div>
          <div className="camp-sample-grid">
            {samplePreviews.map((sample, index) => (
              <Link
                className="camp-sample-card"
                href={`/workbuddy-camp/lessons/${["weekly-report", "meeting-notes", "quality-verification"][index]}`}
                key={sample.label}
              >
                <div className="camp-sample-image-wrap">
                  <Image
                    src={sample.image}
                    alt={sample.alt}
                    fill
                    sizes="(max-width: 820px) 100vw, 33vw"
                    className="camp-sample-image"
                  />
                  <span className="camp-sample-open">打开课例 ↗</span>
                </div>
                <div className="camp-sample-copy">
                  <span>{sample.label}</span>
                  <h3>{sample.title}</h3>
                  <p>{sample.detail}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="camp-section camp-roadmap" id="roadmap">
        <div className="container">
          <div className="camp-section-heading">
            <p className="camp-overline">从零基础到独立复用</p>
            <h2>三天三步，学技能，也学怎么把活做成流程。</h2>
            <p>AI 不只是替你写几段文字。先从一件小事练起，再把稳定的方法留下来，逐步形成 AI 数智化工作习惯。</p>
          </div>
          <ol className="camp-roadmap-grid">
            {learningPath.map((step) => (
              <li className="camp-roadmap-card" key={step.day}>
                <span className="camp-roadmap-day">DAY {step.day}</span>
                <h3>{step.title}</h3>
                <strong>{step.result}</strong>
                <p>{step.detail}</p>
              </li>
            ))}
          </ol>
          <p className="camp-roadmap-takeaway">最后留下的不是一堆笔记，而是你能继续修改、继续使用的提示词、模板、核对清单和工作流。</p>
        </div>
      </section>

      {/* Pain Points */}
      <section className="camp-section camp-pain">
        <div className="container">
          <div className="camp-section-heading">
            <p className="camp-overline">先对号入座</p>
            <h2>如果这些事让你头疼，这门课就从这里开始。</h2>
          </div>
          <div className="camp-pain-grid">
            {painPoints.map((p) => (
              <article className="camp-pain-card" key={p.title}>
                <span className="camp-pain-icon" aria-hidden="true">
                  {p.icon}
                </span>
                <h3>{p.title}</h3>
                <p>{p.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Our Difference */}
      <section className="camp-section camp-diff">
        <div className="container">
          <div className="camp-section-heading">
            <p className="camp-overline">我们的做法不一样</p>
            <h2>从会用 WorkBuddy，到会设计自己的 AI 工作流程。</h2>
          </div>
          <div className="camp-diff-table-wrap">
            <table className="camp-diff-table">
              <caption>WorkBuddy 实战营的四项可交付优势</caption>
              <thead>
                <tr>
                  <th scope="col">核心卖点</th>
                  <th scope="col">课程安排</th>
                  <th scope="col">学员收获</th>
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
      <section className="camp-section camp-curriculum" id="curriculum">
        <div className="container">
          <div className="camp-section-heading">
            <p className="camp-overline">3 天课程安排</p>
            <h2>每天 10 小时，连续三天沉浸实战。</h2>
            <p>不是听课打卡。讲师拆解与示范、学员动手练、现场验收和复盘，围绕真实任务把方法练熟。</p>
          </div>
          <div className="camp-days">
            {campModules.modules.map((day, dayIndex) => (
              <article
                className={`camp-day-card camp-day-${dayIndex + 1}`}
                key={day.day}
              >
                <header className="camp-day-header">
                  <span className="camp-day-label">Day {dayIndex + 1}</span>
                  <h3>{day.title}</h3>
                  <p>{day.duration}</p>
                </header>
                <ul className="camp-day-modules">
                  {day.modules.map((mod, modIndex) => {
                    const slug = lessonSlugs[dayIndex]?.[modIndex];
                    const body = (
                      <>
                        <h4>{mod.name}</h4>
                        <p>{mod.desc}</p>
                        <p className="camp-takeaway">
                          带走：{mod.takeaway}
                        </p>
                      </>
                    );
                    return (
                      <li key={mod.name}>
                        {slug ? (
                          <Link
                            href={`/workbuddy-camp/lessons/${slug}`}
                            className="camp-lesson-link"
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
      <section className="camp-section camp-deliverables">
        <div className="container">
          <div className="camp-section-heading">
            <p className="camp-overline">学完带走什么</p>
            <h2>15 个可复用的工作模板。</h2>
            <p>每一个都配验证清单和常见错误库，不是纸面笔记，是拿来就能用的工作资产。</p>
          </div>
          <div className="camp-deliverable-grid">
            {campModules.deliverables.map((item, index) => (
              <div className="camp-deliverable-item" key={item.name}>
                <span className="camp-deliverable-num">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <strong>{item.name}</strong>
                  <span className="camp-deliverable-cat">{item.category}</span>
                </div>
              </div>
            ))}
          </div>
          <p className="camp-footnote">
            模板随课程开放，报名后即可查看全部模板详情与替换指南。
          </p>
        </div>
      </section>

      {/* Pricing */}
      <section className="camp-section camp-pricing" id="pricing">
        <div className="container">
          <div className="camp-section-heading">
            <p className="camp-overline">选择适合你的版本</p>
            <h2>个人自用，还是团队一起学？</h2>
          </div>
          <div className="camp-pricing-grid">
            <article className="camp-price-card">
              <h3>个人版</h3>
              <p className="camp-price-note">适合职场新人、自由职业者</p>
              <p className="camp-price-amount">
                <strong>¥2,980</strong>
              </p>
              <p className="camp-price-original">原价 ¥3,980</p>
              <ul className="camp-price-features">
                <li>3 天全封闭实战训练（每天 10 小时，9 个核心模块）</li>
                <li>15 个可复用模板</li>
                <li>10 份验证清单</li>
                <li>常见错误库（30+ 条）</li>
                <li>作业批改与反馈</li>
                <li>6 个月模板更新</li>
                <li>校友答疑社群</li>
              </ul>
              <Link href={supportHref("enrollment", "workbuddy-camp", "personal")} className="btn btn-primary camp-price-cta">
                咨询个人班期 →
              </Link>
            </article>

            <article className="camp-price-card camp-price-featured">
              <span className="camp-price-badge">推荐</span>
              <h3>团队版</h3>
              <p className="camp-price-note">适合中层管理者、企业</p>
              <p className="camp-price-amount">
                <strong>¥15,000</strong>
                <span className="camp-price-unit"> / 10 人</span>
              </p>
              <ul className="camp-price-features">
                <li>个人版全部内容</li>
                <li>团队复制指南（管理者手册）</li>
                <li>1 次定制场景需求沟通</li>
                <li>团队专属答疑（1 小时）</li>
                <li>团队进度看板</li>
                <li>6 个月模板更新</li>
              </ul>
              <Link href={supportHref("team", "workbuddy-camp", "team")} className="btn btn-primary camp-price-cta">
                咨询团队版 →
              </Link>
            </article>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="camp-section camp-faq">
        <div className="container">
          <div className="camp-section-heading">
            <p className="camp-overline">常见问题</p>
            <h2>报名前，先看这几个问题。</h2>
          </div>
          <div className="camp-faq-list">
            {faqs.map((f) => (
              <details className="camp-faq-item" key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="camp-section camp-final-cta">
        <div className="container camp-final-inner">
          <h2>30 小时后，带走你的第一套 AI 工作流。</h2>
          <p>
            从第一个办公任务开始，到一套能反复用的个人 AI 系统。讲师全程带练、练习现场验收，报名后当天可看课程大纲。
          </p>
          <div className="camp-final-actions">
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
