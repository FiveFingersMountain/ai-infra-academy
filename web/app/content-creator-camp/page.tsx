import { supportHref } from "@/lib/support";
import { CourseBrief } from "@/app/components/course-brief";
import { beginnerCamps } from "@/lib/course-directory";
import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import "./camp.css";
import campModules from "@/content/content-creator/camp-modules.json";

export const metadata: Metadata = {
  title: "AI 内容创作训战营｜3 天搭建可复用的内容工作流",
  description:
    "华为退休金牌讲师带练，零基础从真实创作任务出发，系统练习选题、文案、脚本、多平台适配与质量核验，带走模板和内容 SOP。",
};

const lessonSlugs = [
  ["topic-generation", "viral-copywriting", "quality-verification"],
  ["video-script", "multi-platform", "ai-visual"],
  ["content-matrix", "batch-production", "content-sop", "capstone-project"],
];

const preAssessment = [
  { q: "你每周需要产出 3 条以上内容（文章/视频/笔记）吗？", yes: "高频创作者，急需提效", no: "低频也没关系，学完能帮你提频" },
  { q: "你是否经常为选题发愁，对着空白页不知道写什么？", yes: "这门课第一步就解决选题枯竭", no: "说明你已经有选题灵感了" },
  { q: "你希望内容更贴近目标读者的问题吗？", yes: "课程会练习如何从真实需求提炼选题", no: "也可以从已有选题开始优化结构" },
  { q: "你想建立可复用的内容生产系统，而不是每次从零开始？", yes: "这正是课程最终目标", no: "你可能更适合入门级课程" },
  { q: "你想减少重复整理、改写和发布准备吗？", yes: "课程会把这些步骤沉淀为模板和流程", no: "也可以重点练习事实核验与表达" },
];

const painPoints = [
  {
    icon: "🤯",
    title: "选题枯竭",
    body: "日更压力下灵感用完，每次对着空白页发呆半小时。",
  },
  {
    icon: "🐌",
    title: "效率低下",
    body: "一条文案改 5 遍还不满意，半天过去只写了一段话。",
  },
  {
    icon: "😰",
    title: "质量不稳定",
    body: "内容表现有起伏，却没有记录受众反馈和可复用的做法。",
  },
  {
    icon: "🧩",
    title: "缺乏系统",
    body: "学了各种技巧，没有可复用的模板和流程，每次从零开始。",
  },
];

const diffRows = [
  ["从哪里开始", "先学理论和工具功能", "先拿一条写不出来的文案，边做边学"],
  ["课堂怎么学", "看演示、记步骤", "讲师拆解 → 学员跟练 → 当场验收"],
  ["AI 结果怎么用", "生成后自己摸索", "核事实、查逻辑、改语气"],
  ["学完留下什么", "听过的知识点", "提示词、模板、验证清单和创作 SOP"],
  ["以后怎么复用", "遇到新内容重新想", "把做通的流程整理成可复用的内容资产"],
];

const learningPath = [
  { day: "01", title: "从需求做出内容初稿", result: "选题库与文案结构", detail: "围绕目标读者生成选题备选，筛选后完成一条有依据的内容初稿。" },
  { day: "02", title: "把多平台内容做稳", result: "短视频脚本与多平台适配", detail: "练习小红书、公众号、短视频三大平台的 AI 内容生产工作流。" },
  { day: "03", title: "让好方法能复用", result: "个人内容 SOP", detail: "把步骤沉淀为模板、SOP 和批量生产工具。" },
];

const samplePreviews = [
  { label: "实战课例 01", title: "内容文案，从选题到定稿", image: "/content-creator-camp/viral-copywriting-preview.webp", alt: "AI 内容创作从选题、结构到事实核验的课程预览", detail: "整理受众问题 → 搭建表达结构 → 对照核验清单验收" },
  { label: "实战课例 02", title: "短视频脚本，全链路 AI", image: "/content-creator-camp/video-script-preview.webp", alt: "AI 内容创作短视频脚本实战课程页面预览", detail: "选题确认 → 分镜脚本 → 配音提示词 → 字幕检查" },
  { label: "实战课例 03", title: "多平台内容，一鱼多吃", image: "/content-creator-camp/multi-platform-preview.webp", alt: "AI 内容创作多平台适配实战课程页面预览", detail: "1 个选题变 5 种内容 → 平台适配 → 批量验证" },
];

const faqs = [
  {
    q: "我完全不会写文案，能跟上吗？",
    a: "课程从零基础开始。Day 1 会带你把一个具体主题整理成有结构、可核验的内容初稿，再按读者和平台要求修改。",
  },
  {
    q: "学完能带走什么？",
    a: "课程实战包包含章节练习单、提示词模板、核验清单、短视频脚本模板和多平台适配指南。",
  },
  {
    q: "和其他 AI 写作课有什么区别？",
    a: "课程从具体创作任务出发，把提示词、事实核验和平台适配放在同一流程里练习。学员带走可编辑模板，并按自己的内容方向调整使用。",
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

export default function ContentCreatorCampPage() {
  return (
    <div className="cc-page">
      {/* Hero */}
      <section className="cc-hero">
        <div className="container cc-hero-inner">
          <div className="cc-hero-copy">
            <p className="cc-eyebrow">线下集训 · 华为退休金牌讲师 · 3 天全封闭训战</p>
            <h1>
              3 天，从选题到发布
              <br />
              <span>搭建可复用的内容流程。</span>
            </h1>
            <p className="cc-hero-sub">
              线下连续 30 小时沉浸训练。零基础也能跟上：讲师现场拆解，学员拿真实创作任务动手练，当面验收与复盘，练出一套自己的 AI 内容生产方法。
            </p>
            <div className="cc-hero-points" aria-label="课程特点">
              <span>华为退休金牌讲师全程带练</span>
              <span>全封闭连续训练，三天集中突破</span>
              <span>模板、话术、SOP 学完带走</span>
            </div>
            <div className="cc-hero-actions">
              <Link href="#pricing" className="btn btn-primary">
                查看课程与报名 →
              </Link>
              <Link href="#samples" className="btn btn-ghost">
                先看真实课例 ↓
              </Link>
              <a href="/downloads/beginner-kits/content-creator.zip" className="btn btn-ghost" download>
                下载课程实战工具包 ↓
              </a>
            </div>
            <dl className="cc-hero-stats">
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

          <aside className="cc-hero-card">
              <div className="cc-card-header">带着任务来，带着流程走</div>
            <div className="cc-card-body">
              <p className="cc-card-label">任务</p>
              <div className="cc-card-code">
                任务：围绕目标读者的问题生成 10 条标题备选
              </div>
              <p className="cc-card-label">AI 返回</p>
              <div className="cc-card-code">
                标题备选 · 结构建议 · 事实与受众核验点
              </div>
              <p className="cc-card-label">你带走</p>
              <ul className="cc-card-checklist">
                <li>✓ 一套清楚、可复用的创作提示词</li>
                <li>✓ 一份检查准确性、受众匹配与平台要求的清单</li>
                <li>✓ 一条下次能照着走的内容生产流程</li>
              </ul>
            </div>
          </aside>
        </div>
      </section>
      <CourseBrief brief={beginnerCamps["content-creator-camp"]} />

      <section className="cc-section cc-brand-gallery" aria-labelledby="cc-brand-gallery-title">
        <div className="container">
          <div className="cc-section-heading">
            <p className="cc-overline">HoBel · 宏贝智创科技有限公司</p>
            <h2 id="cc-brand-gallery-title">先看懂这三天，再决定是否适合你。</h2>
            <p>线下全封闭实战、金牌讲师带练、从创作任务到可复用内容 SOP。</p>
          </div>
          <div className="cc-brand-gallery-grid">
            <figure className="cc-brand-poster">
              <Link href="#pricing" aria-label="查看 AI 内容创作训战营课程与报名信息">
                <Image src="/content-creator-camp/hobel-campaign-01.webp" alt="HoBel AI 内容创作训战营介绍：3 天全封闭实战，每天 10 小时，华为退休金牌讲师线下带练" width={720} height={1279} sizes="(max-width: 720px) 88vw, 380px" />
              </Link>
              <figcaption>3 天全封闭实战 · 每天 10 小时 · 讲师线下带练</figcaption>
            </figure>
            <figure className="cc-brand-poster">
              <Link href="#pricing" aria-label="查看三天成长路径与训战营报名信息">
                <Image src="/content-creator-camp/hobel-campaign-02.webp" alt="HoBel AI 内容创作训战营学习路径：从内容初稿到个人内容 SOP" width={720} height={1279} sizes="(max-width: 720px) 88vw, 380px" />
              </Link>
              <figcaption>从第一条内容初稿，走到个人内容 SOP</figcaption>
            </figure>
          </div>
        </div>
      </section>

      <section className="cc-section cc-samples" id="samples">
        <div className="container">
          <div className="cc-section-heading">
            <p className="cc-overline">先看真实课例</p>
            <h2>不是听完就算。每一课都有任务、步骤和验收。</h2>
            <p>以下预览来自课程讲义页面。点开就能读一段真实课程内容，先判断适不适合自己。</p>
          </div>
          <div className="cc-sample-grid">
            {samplePreviews.map((sample, index) => (
              <Link
                className="cc-sample-card"
                href={`/content-creator-camp/lessons/${["viral-copywriting", "video-script", "multi-platform"][index]}`}
                key={sample.label}
              >
                <div className="cc-sample-image-wrap">
                  <Image
                    src={sample.image}
                    alt={sample.alt}
                    fill
                    sizes="(max-width: 820px) 100vw, 33vw"
                    className="cc-sample-image"
                  />
                  <span className="cc-sample-open">打开课例 ↗</span>
                </div>
                <div className="cc-sample-copy">
                  <span>{sample.label}</span>
                  <h3>{sample.title}</h3>
                  <p>{sample.detail}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="cc-section cc-roadmap" id="roadmap">
        <div className="container">
          <div className="cc-section-heading">
            <p className="cc-overline">从零基础到独立复用</p>
            <h2>三天三步，学技能，也学怎么把活做成流程。</h2>
            <p>AI 不只是替你写几段文字。先从一条文案练起，再把稳定的方法留下来，逐步形成 AI 内容生产习惯。</p>
          </div>
          <ol className="cc-roadmap-grid">
            {learningPath.map((step) => (
              <li className="cc-roadmap-card" key={step.day}>
                <span className="cc-roadmap-day">DAY {step.day}</span>
                <h3>{step.title}</h3>
                <strong>{step.result}</strong>
                <p>{step.detail}</p>
              </li>
            ))}
          </ol>
          <p className="cc-roadmap-takeaway">最后留下的不是一堆笔记，而是你能继续修改、继续使用的提示词、模板、验证清单和内容 SOP。</p>
        </div>
      </section>

      {/* Pain Points */}
      <section className="cc-section cc-pain">
        <div className="container">
          <div className="cc-section-heading">
            <p className="cc-overline">先对号入座</p>
            <h2>如果这些事让你头疼，这门课就从这里开始。</h2>
          </div>
          <div className="cc-pain-grid">
            {painPoints.map((p) => (
              <article className="cc-pain-card" key={p.title}>
                <span className="cc-pain-icon" aria-hidden="true">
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
      <section className="cc-section camp-assessment">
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
      <section className="cc-section cc-diff">
        <div className="container">
          <div className="cc-section-heading">
            <p className="cc-overline">我们的做法不一样</p>
            <h2>从会用 AI 写文案，到会设计自己的内容生产流程。</h2>
          </div>
          <div className="cc-diff-table-wrap">
            <table className="cc-diff-table">
              <caption>AI 内容创作训战营与其他 AI 课程的区别</caption>
              <thead>
                <tr>
                  <th scope="col">维度</th>
                  <th scope="col">大多数课程</th>
                  <th scope="col">AI 内容创作训战营</th>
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
      <section className="cc-section cc-curriculum" id="curriculum">
        <div className="container">
          <div className="cc-section-heading">
            <p className="cc-overline">3 天课程安排</p>
            <h2>每天 10 小时，连续三天沉浸实战。</h2>
            <p>不是听课打卡。讲师拆解与示范、学员动手练、现场验收和复盘，围绕真实创作任务把方法练熟。</p>
          </div>
          <div className="cc-days">
            {campModules.modules.map((day, dayIndex) => (
              <article
                className={`cc-day-card cc-day-${dayIndex + 1}`}
                key={day.day}
              >
                <header className="cc-day-header">
                  <span className="cc-day-label">Day {dayIndex + 1}</span>
                  <h3>{day.title}</h3>
                  <p>{day.duration}</p>
                </header>
                <ul className="cc-day-modules">
                  {day.modules.map((mod, modIndex) => {
                    const slug = lessonSlugs[dayIndex]?.[modIndex];
                    const body = (
                      <>
                        <h4>{mod.name}</h4>
                        <p>{mod.desc}</p>
                        <p className="cc-takeaway">
                          带走：{mod.takeaway}
                        </p>
                      </>
                    );
                    return (
                      <li key={mod.name}>
                        {slug ? (
                          <Link
                            href={`/content-creator-camp/lessons/${slug}`}
                            className="cc-lesson-link"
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
      <section className="cc-section cc-deliverables">
        <div className="container">
          <div className="cc-section-heading">
            <p className="cc-overline">学完带走什么</p>
            <h2>15 个可复用的创作模板。</h2>
            <p>每一个都配验证清单和常见错误库，不是纸面笔记，是拿来就能用的内容资产。</p>
          </div>
          <div className="cc-deliverable-grid">
            {campModules.deliverables.map((item, index) => (
              <div className="cc-deliverable-item" key={item.name}>
                <span className="cc-deliverable-num">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <strong>{item.name}</strong>
                  <span className="cc-deliverable-cat">{item.category}</span>
                </div>
              </div>
            ))}
          </div>
          <p className="cc-footnote">
            模板随课程开放，报名后即可查看全部模板详情与替换指南。
          </p>
        </div>
      </section>

      {/* Pricing */}
      <section className="cc-section cc-pricing" id="pricing">
        <div className="container">
          <div className="cc-section-heading">
            <p className="cc-overline">选择适合你的版本</p>
            <h2>个人自用，还是团队一起学？</h2>
          </div>
          <div className="cc-pricing-grid">
            <article className="cc-price-card">
              <h3>个人版</h3>
              <p className="cc-price-note">适合自媒体人、内容运营、自由创作者</p>
              <p className="cc-price-amount">
                <strong>¥2,980</strong>
              </p>
              <p className="cc-price-original">原价 ¥3,980</p>
              <ul className="cc-price-features">
                <li>3 天全封闭实战训练（每天 10 小时，9 个核心模块）</li>
                <li>15 个可复用模板</li>
                <li>10 份验证清单</li>
                <li>常见错误库（30+ 条）</li>
                <li>作业批改与反馈</li>
                <li>6 个月模板更新</li>
                <li>校友答疑社群</li>
              </ul>
              <Link href={supportHref("enrollment", "content-creator-camp", "personal")} className="btn btn-primary cc-price-cta">
                咨询个人班期 →
              </Link>
            </article>

            <article className="cc-price-card cc-price-featured">
              <span className="cc-price-badge">推荐</span>
              <h3>团队版</h3>
              <p className="cc-price-note">适合内容团队负责人、企业市场部</p>
              <p className="cc-price-amount">
                <strong>¥15,000</strong>
                <span className="cc-price-unit"> / 10 人</span>
              </p>
              <ul className="cc-price-features">
                <li>个人版全部内容</li>
                <li>团队复制指南（管理者手册）</li>
                <li>1 次定制场景需求沟通</li>
                <li>团队专属答疑（1 小时）</li>
                <li>团队进度看板</li>
                <li>6 个月模板更新</li>
              </ul>
              <Link href={supportHref("team", "content-creator-camp", "team")} className="btn btn-primary cc-price-cta">
                咨询团队版 →
              </Link>
            </article>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="cc-section cc-faq">
        <div className="container">
          <div className="cc-section-heading">
            <p className="cc-overline">常见问题</p>
            <h2>报名前，先看这几个问题。</h2>
          </div>
          <div className="cc-faq-list">
            {faqs.map((f) => (
              <details className="cc-faq-item" key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="cc-section cc-final-cta">
        <div className="container cc-final-inner">
          <h2>30 小时后，带走你的第一套 AI 内容生产系统。</h2>
          <p>
            从一条有依据的内容初稿开始，逐步搭建可复用的个人内容生产系统。讲师带练，练习现场验收，报名后可查看课程大纲。
          </p>
          <div className="cc-final-actions">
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
