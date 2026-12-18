import { supportHref } from "@/lib/support";
import { CourseBrief } from "@/app/components/course-brief";
import { beginnerCamps } from "@/lib/course-directory";
import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import "./camp.css";
import campModules from "@/content/personal-brand/camp-modules.json";

export const metadata: Metadata = {
  title: "AI 个人品牌训战营｜3 天用 AI 打造你的个人 IP",
  description:
    "华为退休金牌讲师带练，零基础从个人定位出发，3 天练会 AI 内容矩阵、多平台运营和获客系统，带走品牌 SOP 与模板库。",
};

const lessonSlugs = [
  ["brand-positioning", "ai-persona", "competitor-analysis"],
  ["xiaohongshu", "wechat-article", "video-script"],
  ["acquisition-funnel", "private-domain", "brand-sop", "capstone-project"],
];

const preAssessment = [
  { q: "你有专业能力但不知道怎么包装和传播？", yes: "Day 1 就用三角模型帮你找准定位", no: "说明你已经有不错的品牌意识了" },
  { q: "你想在小红书/公众号等平台建立个人 IP 吗？", yes: "课程三大平台全链路实战", no: "即使不在这些平台，方法也通用" },
  { q: "你是否发了很多内容但粉丝增长缓慢？", yes: "课程教你用差异化定位和 AI 提效突破增长", no: "恭喜，你的内容已经有一定吸引力" },
  { q: "你想把专业知识变成可以变现的产品？", yes: "Day 3 专门训练获客漏斗和变现路径", no: "如果你更想做内容创作，看看内容营" },
  { q: "你希望建立一套可持续的个人品牌运营系统？", yes: "课程最终产物就是可复用的品牌运营 SOP", no: "你可能更适合入门级课程" },
];

const painPoints = [
  {
    icon: "🫥",
    title: "没有辨识度",
    body: "发了很多内容，但没有个人特色，粉丝记不住你是谁。",
  },
  {
    icon: "📉",
    title: "涨粉太慢",
    body: "每周发 5 条内容，粉丝只涨了个位数，不知道怎么突破。",
  },
  {
    icon: "💸",
    title: "变现困难",
    body: "有流量但不知道怎么转化，发了广告反而掉粉。",
  },
  {
    icon: "😩",
    title: "坚持不下去",
    body: "每次激情满满开始做，两周后就断更，不知道怎么做持续内容。",
  },
];

const diffRows = [
  ["从哪里开始", "先学各个平台的规则", "先找到你的差异化定位，再选平台"],
  ["课堂怎么学", "看案例、记技巧", "讲师拆解 → 学员跟练 → 当场发布"],
  ["内容怎么用", "发出去就不管了", "核质量、看数据、优化下一轮"],
  ["学完留下什么", "听过的技巧", "定位画布、内容模板和获客 SOP"],
  ["以后怎么复用", "灵感来了就发", "把内容生产做成系统化的工作流"],
];

const learningPath = [
  { day: "01", title: "先找准定位", result: "品牌定位与 AI 人设", detail: "用三角模型找到差异化，5 分钟建立专业人设包。" },
  { day: "02", title: "把内容矩阵做稳", result: "小红书、公众号、短视频", detail: "练习三大平台的 AI 内容生产工作流。" },
  { day: "03", title: "让内容能获客", result: "获客系统与持续运营", detail: "搭建从曝光到成交的自动化链路。" },
];

const samplePreviews = [
  { label: "实战课例 01", title: "品牌定位，找到你的独特卖点", image: "/personal-brand-camp/brand-positioning-preview.webp", alt: "AI 个人品牌 品牌定位实战课程页面预览", detail: "三角模型 → 用户画像 → 差异化策略" },
  { label: "实战课例 02", title: "小红书笔记，AI 全流程", image: "/personal-brand-camp/xiaohongshu-preview.webp", alt: "AI 个人品牌 小红书笔记实战课程页面预览", detail: "选题 → 标题 → 正文 → 标签 → 封面文案" },
  { label: "实战课例 03", title: "获客漏斗，从曝光到成交", image: "/personal-brand-camp/acquisition-funnel-preview.webp", alt: "AI 个人品牌 获客漏斗实战课程页面预览", detail: "公域引流 → 私域沉淀 → 自动转化" },
];

const faqs = [
  {
    q: "我还没有任何粉丝，能学吗？",
    a: "可以。课程从 0 开始，先找到你的差异化定位，再建内容矩阵。很多学员是从 0 粉开始，3 个月做到 5000+ 粉丝。",
  },
  {
    q: "学完能带走什么？",
    a: "15 个模板、10 份验证清单。包括定位画布、小红书笔记模板、获客漏斗模板、品牌运营 SOP 等。",
  },
  {
    q: "和其他个人品牌课有什么区别？",
    a: "大多数课程教你记技巧和案例。这门课从定位倒推，每个环节配三件套：内容模板 + 验证清单 + 常见错误库。学完带走的不是笔记，是可以直接复用的品牌运营资产。",
  },
  {
    q: "课程怎么上？",
    a: "线下全封闭训练，连续 3 天、每天 10 小时。讲师现场拆解和示范，学员当场动手练，练习反馈与阶段复盘贯穿全程。具体班期和地点以报名页面说明为准。",
  },
  {
    q: "课程结束后还能获得支持吗？",
    a: "购买后 6 个月内免费获取新增内容模板和案例更新。同时加入校友社群，遇到问题可以随时交流。",
  },
  {
    q: "如何退款？",
    a: "开课前 48 小时可全额退款。开课后不支持退款，但可以把名额转让给其他人。具体规则以订单协议为准。",
  },
];

export default function PersonalBrandCampPage() {
  return (
    <div className="pb-page">
      {/* Hero */}
      <section className="pb-hero">
        <div className="container pb-hero-inner">
          <div className="pb-hero-copy">
            <p className="pb-eyebrow">线下集训 · 华为退休金牌讲师 · 3 天全封闭训战</p>
            <h1>
              3 天，用 AI
              <br />
              <span>打造你的个人 IP。</span>
            </h1>
            <p className="pb-hero-sub">
              线下连续 30 小时沉浸训练。零基础也能跟上：讲师现场拆解，学员拿真实品牌任务动手练，当面验收与复盘，练出一套自己的品牌运营系统。
            </p>
            <div className="pb-hero-points" aria-label="课程特点">
              <span>华为退休金牌讲师全程带练</span>
              <span>全封闭连续训练，三天集中突破</span>
              <span>定位、模板、获客 SOP 学完带走</span>
            </div>
            <div className="pb-hero-actions">
              <Link href="#pricing" className="btn btn-primary">
                查看课程与报名 →
              </Link>
              <Link href="#samples" className="btn btn-ghost">
                先看真实课例 ↓
              </Link>
              <a href="/downloads/beginner-kits/personal-brand.zip" className="btn btn-ghost" download>
                下载课程实战工具包 ↓
              </a>
            </div>
            <dl className="pb-hero-stats">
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

          <aside className="pb-hero-card">
              <div className="pb-card-header">带着任务来，带着品牌 SOP 走</div>
            <div className="pb-card-body">
              <p className="pb-card-label">任务</p>
              <div className="pb-card-code">
                任务：帮我定位个人品牌，我是做 XX 的。
              </div>
              <p className="pb-card-label">AI 返回</p>
              <div className="pb-card-code">
                定位方案 · 用户画像 · 差异化策略
              </div>
              <p className="pb-card-label">你带走</p>
              <ul className="pb-card-checklist">
                <li>✓ 一套清晰的品牌定位画布</li>
                <li>✓ 一份可复用的内容生产 SOP</li>
                <li>✓ 一条从曝光到获客的完整链路</li>
              </ul>
            </div>
          </aside>
        </div>
      </section>
      <CourseBrief brief={beginnerCamps["personal-brand-camp"]} />

      <section className="pb-section pb-brand-gallery" aria-labelledby="pb-brand-gallery-title">
        <div className="container">
          <div className="pb-section-heading">
            <p className="pb-overline">HoBel · 宏贝智创科技有限公司</p>
            <h2 id="pb-brand-gallery-title">先看懂这三天，再决定是否适合你。</h2>
            <p>线下全封闭实战、金牌讲师带练、从个人定位到品牌运营系统。</p>
          </div>
          <div className="pb-brand-gallery-grid">
            <figure className="pb-brand-poster">
              <Link href="#pricing" aria-label="查看 AI 个人品牌训战营课程与报名信息">
                <Image src="/personal-brand-camp/hobel-campaign-01.webp" alt="HoBel AI 个人品牌训战营介绍：3 天全封闭实战，每天 10 小时，华为退休金牌讲师线下带练" width={720} height={1279} sizes="(max-width: 720px) 88vw, 380px" />
              </Link>
              <figcaption>3 天全封闭实战 · 每天 10 小时 · 讲师线下带练</figcaption>
            </figure>
            <figure className="pb-brand-poster">
              <Link href="#pricing" aria-label="查看三天成长路径与训战营报名信息">
                <Image src="/personal-brand-camp/hobel-campaign-02.webp" alt="HoBel AI 个人品牌训战营学习路径：从品牌定位到获客系统的完整链路" width={720} height={1279} sizes="(max-width: 720px) 88vw, 380px" />
              </Link>
              <figcaption>从品牌定位，走到获客运营系统</figcaption>
            </figure>
          </div>
        </div>
      </section>

      <section className="pb-section pb-samples" id="samples">
        <div className="container">
          <div className="pb-section-heading">
            <p className="pb-overline">先看真实课例</p>
            <h2>不是听完就算。每一课都有任务、步骤和验收。</h2>
            <p>以下预览来自课程讲义页面。点开就能读一段真实课程内容，先判断适不适合自己。</p>
          </div>
          <div className="pb-sample-grid">
            {samplePreviews.map((sample, index) => (
              <Link
                className="pb-sample-card"
                href={`/personal-brand-camp/lessons/${["brand-positioning", "xiaohongshu", "acquisition-funnel"][index]}`}
                key={sample.label}
              >
                <div className="pb-sample-image-wrap">
                  <Image
                    src={sample.image}
                    alt={sample.alt}
                    fill
                    sizes="(max-width: 820px) 100vw, 33vw"
                    className="pb-sample-image"
                  />
                  <span className="pb-sample-open">打开课例 ↗</span>
                </div>
                <div className="pb-sample-copy">
                  <span>{sample.label}</span>
                  <h3>{sample.title}</h3>
                  <p>{sample.detail}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="pb-section pb-roadmap" id="roadmap">
        <div className="container">
          <div className="pb-section-heading">
            <p className="pb-overline">从零基础到品牌运营</p>
            <h2>三天三步，学内容，也学怎么把品牌做成系统。</h2>
            <p>AI 不只是替你写几段文案。先从一个定位练起，再把稳定的方法留下来，逐步形成个人品牌运营习惯。</p>
          </div>
          <ol className="pb-roadmap-grid">
            {learningPath.map((step) => (
              <li className="pb-roadmap-card" key={step.day}>
                <span className="pb-roadmap-day">DAY {step.day}</span>
                <h3>{step.title}</h3>
                <strong>{step.result}</strong>
                <p>{step.detail}</p>
              </li>
            ))}
          </ol>
          <p className="pb-roadmap-takeaway">最后留下的不是一堆笔记，而是你能继续修改、继续使用的定位画布、内容模板、获客 SOP 和工作流。</p>
        </div>
      </section>

      {/* Pain Points */}
      <section className="pb-section pb-pain">
        <div className="container">
          <div className="pb-section-heading">
            <p className="pb-overline">先对号入座</p>
            <h2>如果这些事让你头疼，这门课就从这里开始。</h2>
          </div>
          <div className="pb-pain-grid">
            {painPoints.map((p) => (
              <article className="pb-pain-card" key={p.title}>
                <span className="pb-pain-icon" aria-hidden="true">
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
      <section className="pb-section camp-assessment">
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
      <section className="pb-section pb-diff">
        <div className="container">
          <div className="pb-section-heading">
            <p className="pb-overline">我们的做法不一样</p>
            <h2>从会用 AI 做内容，到会设计自己的品牌运营系统。</h2>
          </div>
          <div className="pb-diff-table-wrap">
            <table className="pb-diff-table">
              <caption>AI 个人品牌训战营与其他品牌课程的区别</caption>
              <thead>
                <tr>
                  <th scope="col">维度</th>
                  <th scope="col">大多数课程</th>
                  <th scope="col">AI 个人品牌训战营</th>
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
      <section className="pb-section pb-curriculum" id="curriculum">
        <div className="container">
          <div className="pb-section-heading">
            <p className="pb-overline">3 天课程安排</p>
            <h2>每天 10 小时，连续三天沉浸实战。</h2>
            <p>不是听课打卡。讲师拆解与示范、学员动手练、现场验收和复盘，围绕真实品牌任务把方法练熟。</p>
          </div>
          <div className="pb-days">
            {campModules.modules.map((day, dayIndex) => (
              <article
                className={`pb-day-card pb-day-${dayIndex + 1}`}
                key={day.day}
              >
                <header className="pb-day-header">
                  <span className="pb-day-label">Day {dayIndex + 1}</span>
                  <h3>{day.title}</h3>
                  <p>{day.duration}</p>
                </header>
                <ul className="pb-day-modules">
                  {day.modules.map((mod, modIndex) => {
                    const slug = lessonSlugs[dayIndex]?.[modIndex];
                    const body = (
                      <>
                        <h4>{mod.name}</h4>
                        <p>{mod.desc}</p>
                        <p className="pb-takeaway">
                          带走：{mod.takeaway}
                        </p>
                      </>
                    );
                    return (
                      <li key={mod.name}>
                        {slug ? (
                          <Link
                            href={`/personal-brand-camp/lessons/${slug}`}
                            className="pb-lesson-link"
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
      <section className="pb-section pb-deliverables">
        <div className="container">
          <div className="pb-section-heading">
            <p className="pb-overline">学完带走什么</p>
            <h2>15 个可复用的品牌运营模板。</h2>
            <p>每一个都配验证清单和常见错误库，不是纸面笔记，是拿来就能用的品牌资产。</p>
          </div>
          <div className="pb-deliverable-grid">
            {campModules.deliverables.map((item, index) => (
              <div className="pb-deliverable-item" key={item.name}>
                <span className="pb-deliverable-num">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div>
                  <strong>{item.name}</strong>
                  <span className="pb-deliverable-cat">{item.category}</span>
                </div>
              </div>
            ))}
          </div>
          <p className="pb-footnote">
            模板随课程开放，报名后即可查看全部模板详情与替换指南。
          </p>
        </div>
      </section>

      {/* Pricing */}
      <section className="pb-section pb-pricing" id="pricing">
        <div className="container">
          <div className="pb-section-heading">
            <p className="pb-overline">选择适合你的版本</p>
            <h2>个人自用，还是团队一起学？</h2>
          </div>
          <div className="pb-pricing-grid">
            <article className="pb-price-card">
              <h3>个人版</h3>
              <p className="pb-price-note">适合自由职业者、内容创作者</p>
              <p className="pb-price-amount">
                <strong>¥2,980</strong>
              </p>
              <p className="pb-price-original">原价 ¥3,980</p>
              <ul className="pb-price-features">
                <li>3 天全封闭实战训练（每天 10 小时，9 个核心模块）</li>
                <li>15 个品牌运营模板</li>
                <li>10 份验证清单</li>
                <li>常见错误库（30+ 条）</li>
                <li>作业批改与反馈</li>
                <li>6 个月模板更新</li>
                <li>校友答疑社群</li>
              </ul>
              <Link href={supportHref("enrollment", "personal-brand-camp", "personal")} className="btn btn-primary pb-price-cta">
                咨询个人班期 →
              </Link>
            </article>

            <article className="pb-price-card pb-price-featured">
              <span className="pb-price-badge">推荐</span>
              <h3>团队版</h3>
              <p className="pb-price-note">适合品牌管理者、企业市场团队</p>
              <p className="pb-price-amount">
                <strong>¥15,000</strong>
                <span className="pb-price-unit"> / 10 人</span>
              </p>
              <ul className="pb-price-features">
                <li>个人版全部内容</li>
                <li>团队复制指南（管理者手册）</li>
                <li>1 次定制场景需求沟通</li>
                <li>团队专属答疑（1 小时）</li>
                <li>团队进度看板</li>
                <li>6 个月模板更新</li>
              </ul>
              <Link href={supportHref("team", "personal-brand-camp", "team")} className="btn btn-primary pb-price-cta">
                咨询团队版 →
              </Link>
            </article>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="pb-section pb-faq">
        <div className="container">
          <div className="pb-section-heading">
            <p className="pb-overline">常见问题</p>
            <h2>报名前，先看这几个问题。</h2>
          </div>
          <div className="pb-faq-list">
            {faqs.map((f) => (
              <details className="pb-faq-item" key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="pb-section pb-final-cta">
        <div className="container pb-final-inner">
          <h2>30 小时后，带走你的第一套个人品牌运营系统。</h2>
          <p>
            从品牌定位开始，到一套能反复用的个人品牌运营系统。讲师全程带练、练习现场验收，报名后当天可看课程大纲。
          </p>
          <div className="pb-final-actions">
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
