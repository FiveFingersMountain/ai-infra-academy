import { supportHref } from "@/lib/support";
import { CourseBrief } from "@/app/components/course-brief";
import { beginnerCamps } from "@/lib/course-directory";
import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import "./camp.css";
import campModules from "@/content/code-starter/camp-modules.json";

export const metadata: Metadata = {
  title: "AI 编程入门训战营｜3 天完成第一个可运行作品",
  description:
    "华为退休金牌讲师带练，从需求拆解、AI 协作到运行测试与安全检查，完成网页、自动化和小工具练习，带走可运行代码与开发 SOP。",
};

const lessonSlugs = [
  ["ai-coding-mindset", "dev-setup", "first-website"],
  ["portfolio-site", "automation-scripts", "mini-tools"],
  ["api-calling", "debugging", "dev-workflow", "capstone-project"],
];

const preAssessment = [
  { q: "你有重复性的工作任务想要自动化吗？", yes: "课程 Day 2 就能帮你做出自动化脚本", no: "即使没有，学编程也能创造新的可能" },
  { q: "你是否想学编程但觉得太难、不知从何开始？", yes: "课程从需求拆解和最小功能开始练习", no: "也适合已有基础的人练 AI 协作流程" },
  { q: "你的工作中需要处理大量 Excel/数据吗？", yes: "Day 2 教你用代码自动处理 Excel 和数据", no: "即使不多，编程技能也会让你更灵活" },
  { q: "你想拥有自己的个人网站或小工具？", yes: "Day 1 就能让你的第一个网站上线", no: "学完编程后你可能就会想做了" },
  { q: "你希望用 AI 辅助完成一个能运行的程序？", yes: "课程包含网页、自动化与工具项目练习", no: "如果你更想做数据分析，看看数据营" },
];

const painPoints = [
  {
    icon: "😵",
    title: "编程太难了",
    body: "想学编程但看到代码就头疼，学了三个月还是什么都做不出来。",
  },
  {
    icon: "🐌",
    title: "重复劳动多",
    body: "每天花 2 小时手动整理文件、处理表格，明明可以让电脑自动做。",
  },
  {
    icon: "💸",
    title: "外包太贵了",
    body: "想做个小工具或网站，找外包报价几万块，自己做又不会。",
  },
  {
    icon: "🤷",
    title: "不知道怎么开始",
    body: "看了一堆教程，不知道学了能干什么，也做不出任何实际东西。",
  },
];

const diffRows = [
  ["从哪里开始", "先学语法和数据结构", "先描述你想做什么，AI 帮你写代码"],
  ["课堂怎么学", "看视频、抄代码", "讲师拆解 → 学员跟练 → 当场跑通"],
  ["出了 Bug 怎么办", "自己搜 Stack Overflow", "用 AI 定位问题、理解报错、修复代码"],
  ["学完留下什么", "看过的教程", "代码模板、项目源码和开发 SOP"],
  ["以后怎么复用", "遇到新项目从头来", "把项目模板和代码库沉淀成可复用资产"],
];

const learningPath = [
  { day: "01", title: "先跑通第一个项目", result: "环境搭建与第一个网页", detail: "装好工具，从 Hello World 到部署上线。" },
  { day: "02", title: "完成三个真实项目", result: "个人网站、自动化脚本、小工具", detail: "用 AI 做出三个你真正会用的软件。" },
  { day: "03", title: "建立开发习惯", result: "API 调用、调试与个人工作流", detail: "把 AI 编程变成日常习惯，建立持续学习路径。" },
];

const samplePreviews = [
  { label: "实战课例 01", title: "第一个网页，从零到上线", image: "/code-starter-camp/first-website-preview.webp", alt: "AI 编程入门 第一个网页实战课程页面预览", detail: "Hello World → 美化 → 部署 → 分享给朋友" },
  { label: "实战课例 02", title: "自动化脚本，让电脑帮你干活", image: "/code-starter-camp/automation-preview.webp", alt: "AI 编程入门 自动化脚本实战课程页面预览", detail: "描述需求 → AI 写代码 → 测试 → 日常使用" },
  { label: "实战课例 03", title: "出了 Bug，用 AI 修复", image: "/code-starter-camp/debugging-preview.webp", alt: "AI 编程入门 调试修复实战课程页面预览", detail: "故意引入错误 → AI 定位 → 理解原因 → 修复" },
];

const faqs = [
  {
    q: "我完全不会编程，能跟上吗？",
    a: "课程从零基础开始，先学会用清楚的输入、规则和验收条件描述需求，再让 AI 协助生成代码。网页从本地预览起步，部署前会按检查清单复核。",
  },
  {
    q: "学完能带走什么？",
    a: "15 个代码模板、10 份检查清单。包括个人网站模板、自动化脚本库、调试话术库、开发 SOP 等。",
  },
  {
    q: "和其他编程课有什么区别？",
    a: "课程把 AI 编程放进完整工程流程：需求拆解、代码生成、运行验证、修改和文档沉淀。每位学员都需要独立完成关键步骤。",
  },
  {
    q: "课程怎么上？",
    a: "线下全封闭训练，连续 3 天、每天 10 小时。讲师现场拆解和示范，学员当场动手练，练习反馈与阶段复盘贯穿全程。具体班期和地点以报名页面说明为准。",
  },
  {
    q: "课程结束后还能获得支持吗？",
    a: "购买后 6 个月内免费获取新增代码模板和案例更新。同时加入校友社群，遇到问题可以随时交流。",
  },
  {
    q: "如何退款？",
    a: "开课前 48 小时可全额退款。开课后不支持退款，但可以把名额转让给其他人。具体规则以订单协议为准。",
  },
];

export default function CodeStarterCampPage() {
  return (
    <div className="cs-page">
      {/* Hero */}
      <section className="cs-hero">
        <div className="container cs-hero-inner">
          <div className="cs-hero-copy">
            <p className="cs-eyebrow">线下集训 · 华为退休金牌讲师 · 3 天全封闭训战</p>
            <h1>
              3 天，零基础
              <br />
              <span>做出你的第一个软件。</span>
            </h1>
            <p className="cs-hero-sub">
              线下连续 30 小时沉浸训练。不需要编程基础：从需求拆解开始，学习让 AI 协助写代码，并亲自运行、检查和修改，完成网页、自动化与小工具项目练习。
            </p>
            <div className="cs-hero-points" aria-label="课程特点">
              <span>华为退休金牌讲师全程带练</span>
              <span>零基础友好，AI 帮你写代码</span>
              <span>代码模板、开发 SOP 学完带走</span>
            </div>
            <div className="cs-hero-actions">
              <Link href="#pricing" className="btn btn-primary">
                查看课程与报名 →
              </Link>
              <Link href="#samples" className="btn btn-ghost">
                先看真实课例 ↓
              </Link>
              <a href="/downloads/beginner-kits/code-starter.zip" className="btn btn-ghost" download>
                下载课程实战工具包 ↓
              </a>
            </div>
            <dl className="cs-hero-stats">
              <div>
                <dt>30 小时</dt>
                <dd>沉浸式训战</dd>
              </div>
              <div>
                <dt>15 份</dt>
                <dd>代码模板</dd>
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

          <aside className="cs-hero-card">
              <div className="cs-card-header">带着任务来，带着软件走</div>
            <div className="cs-card-body">
              <p className="cs-card-label">任务</p>
              <div className="cs-card-code">
                任务：帮我做一个个人网站，包含简介、作品集和联系方式。
              </div>
              <p className="cs-card-label">AI 返回</p>
              <div className="cs-card-code">
                网站代码 · 页面结构 · 可直接部署的文件
              </div>
              <p className="cs-card-label">你带走</p>
              <ul className="cs-card-checklist">
                <li>✓ 一套可部署的个人网站代码</li>
                <li>✓ 一份 AI 编程开发 SOP</li>
                <li>✓ 一套可复用的项目代码模板</li>
              </ul>
            </div>
          </aside>
        </div>
      </section>
      <CourseBrief brief={beginnerCamps["code-starter-camp"]} />

      <section className="cs-section cs-brand-gallery" aria-labelledby="cs-brand-gallery-title">
        <div className="container">
          <div className="cs-section-heading">
            <p className="cs-overline">HoBel · 宏贝智创科技有限公司</p>
            <h2 id="cs-brand-gallery-title">先看懂这三天，再决定是否适合你。</h2>
            <p>线下全封闭实战、金牌讲师带练、从零编程到做出真实软件。</p>
          </div>
          <div className="cs-brand-gallery-grid">
            <figure className="cs-brand-poster">
              <Link href="#pricing" aria-label="查看 AI 编程入门训战营课程与报名信息">
                <Image src="/code-starter-camp/hobel-campaign-01.webp" alt="HoBel AI 编程入门训战营介绍：3 天全封闭实战，每天 10 小时，华为退休金牌讲师线下带练" width={720} height={1279} sizes="(max-width: 720px) 88vw, 380px" />
              </Link>
              <figcaption>3 天全封闭实战 · 每天 10 小时 · 讲师线下带练</figcaption>
            </figure>
            <figure className="cs-brand-poster">
              <Link href="#pricing" aria-label="查看三天成长路径与训战营报名信息">
                <Image src="/code-starter-camp/hobel-campaign-02.webp" alt="HoBel AI 编程入门训战营学习路径：从第一个网页到独立开发工作流" width={720} height={1279} sizes="(max-width: 720px) 88vw, 380px" />
              </Link>
              <figcaption>从第一个网页，走到个人开发工作流</figcaption>
            </figure>
          </div>
        </div>
      </section>

      <section className="cs-section cs-samples" id="samples">
        <div className="container">
          <div className="cs-section-heading">
            <p className="cs-overline">先看真实课例</p>
            <h2>不是听完就算。每一课都有项目、代码和验收。</h2>
            <p>以下预览来自课程讲义页面。点开就能读一段真实课程内容，先判断适不适合自己。</p>
          </div>
          <div className="cs-sample-grid">
            {samplePreviews.map((sample, index) => (
              <Link
                className="cs-sample-card"
                href={`/code-starter-camp/lessons/${["first-website", "automation-scripts", "debugging"][index]}`}
                key={sample.label}
              >
                <div className="cs-sample-image-wrap">
                  <Image
                    src={sample.image}
                    alt={sample.alt}
                    fill
                    sizes="(max-width: 820px) 100vw, 33vw"
                    className="cs-sample-image"
                  />
                  <span className="cs-sample-open">打开课例 ↗</span>
                </div>
                <div className="cs-sample-copy">
                  <span>{sample.label}</span>
                  <h3>{sample.title}</h3>
                  <p>{sample.detail}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="cs-section cs-roadmap" id="roadmap">
        <div className="container">
          <div className="cs-section-heading">
            <p className="cs-overline">从零基础到独立开发</p>
            <h2>三天三步，学编程，也学怎么用 AI 做项目。</h2>
            <p>AI 不只是替你写几行代码。先从一个小项目练起，再把稳定的方法留下来，逐步建立 AI 辅助开发习惯。</p>
          </div>
          <ol className="cs-roadmap-grid">
            {learningPath.map((step) => (
              <li className="cs-roadmap-card" key={step.day}>
                <span className="cs-roadmap-day">DAY {step.day}</span>
                <h3>{step.title}</h3>
                <strong>{step.result}</strong>
                <p>{step.detail}</p>
              </li>
            ))}
          </ol>
          <p className="cs-roadmap-takeaway">最后留下的不是一堆教程，而是你能继续修改、继续使用的代码模板、项目源码、开发 SOP 和工作流。</p>
        </div>
      </section>

      {/* Pain Points */}
      <section className="cs-section cs-pain">
        <div className="container">
          <div className="cs-section-heading">
            <p className="cs-overline">先对号入座</p>
            <h2>如果这些事让你头疼，这门课就从这里开始。</h2>
          </div>
          <div className="cs-pain-grid">
            {painPoints.map((p) => (
              <article className="cs-pain-card" key={p.title}>
                <span className="cs-pain-icon" aria-hidden="true">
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
      <section className="cs-section camp-assessment">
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
      <section className="cs-section cs-diff">
        <div className="container">
          <div className="cs-section-heading">
            <p className="cs-overline">我们的做法不一样</p>
            <h2>从会用 AI 编程，到会设计自己的开发工作流。</h2>
          </div>
          <div className="cs-diff-table-wrap">
            <table className="cs-diff-table">
              <caption>AI 编程入门训战营与其他编程课程的区别</caption>
              <thead>
                <tr>
                  <th scope="col">维度</th>
                  <th scope="col">大多数课程</th>
                  <th scope="col">AI 编程入门训战营</th>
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
      <section className="cs-section cs-curriculum" id="curriculum">
        <div className="container">
          <div className="cs-section-heading">
            <p className="cs-overline">3 天课程安排</p>
            <h2>每天 10 小时，连续三天沉浸实战。</h2>
            <p>不是听课打卡。讲师拆解与示范、学员动手练、现场验收和复盘，围绕真实项目把方法练熟。</p>
          </div>
          <div className="cs-days">
            {campModules.modules.map((day, dayIndex) => (
              <article
                className={`cs-day-card cs-day-${dayIndex + 1}`}
                key={day.day}
              >
                <header className="cs-day-header">
                  <span className="cs-day-label">Day {dayIndex + 1}</span>
                  <h3>{day.title}</h3>
                  <p>{day.duration}</p>
                </header>
                <ul className="cs-day-modules">
                  {day.modules.map((mod, modIndex) => {
                    const slug = lessonSlugs[dayIndex]?.[modIndex];
                    const body = (
                      <>
                        <h4>{mod.name}</h4>
                        <p>{mod.desc}</p>
                        <p className="cs-takeaway">
                          带走：{mod.takeaway}
                        </p>
                      </>
                    );
                    return (
                      <li key={mod.name}>
                        {slug ? (
                          <Link
                            href={`/code-starter-camp/lessons/${slug}`}
                            className="cs-lesson-link"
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
      <section className="cs-section cs-deliverables">
        <div className="container">
          <div className="cs-section-heading">
            <p className="cs-overline">学完带走什么</p>
            <h2>15 个可复用的代码模板。</h2>
            <p>每一个都配验证清单和常见错误库，不是纸面笔记，是拿来就能用的开发资产。</p>
          </div>
          <div className="cs-deliverable-grid">
            {campModules.deliverables.map((item, index) => (
              <div className="cs-deliverable-item" key={item.name}>
                <span className="cs-deliverable-num">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <strong>{item.name}</strong>
                  <span className="cs-deliverable-cat">{item.category}</span>
                </div>
              </div>
            ))}
          </div>
          <p className="cs-footnote">
            模板随课程开放，报名后即可查看全部模板详情与替换指南。
          </p>
        </div>
      </section>

      {/* Pricing */}
      <section className="cs-section cs-pricing" id="pricing">
        <div className="container">
          <div className="cs-section-heading">
            <p className="cs-overline">选择适合你的版本</p>
            <h2>个人自用，还是团队一起学？</h2>
          </div>
          <div className="cs-pricing-grid">
            <article className="cs-price-card">
              <h3>个人版</h3>
              <p className="cs-price-note">适合编程零基础、想提效的职场人</p>
              <p className="cs-price-amount">
                <strong>¥2,980</strong>
              </p>
              <p className="cs-price-original">原价 ¥3,980</p>
              <ul className="cs-price-features">
                <li>3 天全封闭实战训练（每天 10 小时，9 个核心模块）</li>
                <li>15 个代码模板</li>
                <li>10 份验证清单</li>
                <li>常见错误库（30+ 条）</li>
                <li>作业批改与反馈</li>
                <li>6 个月模板更新</li>
                <li>校友答疑社群</li>
              </ul>
              <Link href={supportHref("enrollment", "code-starter-camp", "personal")} className="btn btn-primary cs-price-cta">
                咨询个人班期 →
              </Link>
            </article>

            <article className="cs-price-card cs-price-featured">
              <span className="cs-price-badge">推荐</span>
              <h3>团队版</h3>
              <p className="cs-price-note">适合技术管理者、企业</p>
              <p className="cs-price-amount">
                <strong>¥15,000</strong>
                <span className="cs-price-unit"> / 10 人</span>
              </p>
              <ul className="cs-price-features">
                <li>个人版全部内容</li>
                <li>团队复制指南（管理者手册）</li>
                <li>1 次定制场景需求沟通</li>
                <li>团队专属答疑（1 小时）</li>
                <li>团队进度看板</li>
                <li>6 个月模板更新</li>
              </ul>
              <Link href={supportHref("team", "code-starter-camp", "team")} className="btn btn-primary cs-price-cta">
                咨询团队版 →
              </Link>
            </article>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="cs-section cs-faq">
        <div className="container">
          <div className="cs-section-heading">
            <p className="cs-overline">常见问题</p>
            <h2>报名前，先看这几个问题。</h2>
          </div>
          <div className="cs-faq-list">
            {faqs.map((f) => (
              <details className="cs-faq-item" key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="cs-section cs-final-cta">
        <div className="container cs-final-inner">
          <h2>30 小时后，带走你的第一个软件和开发 SOP。</h2>
          <p>
            从第一个项目开始，到一套能反复用的个人 AI 开发系统。讲师全程带练、练习现场验收，报名后当天可看课程大纲。
          </p>
          <div className="cs-final-actions">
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
