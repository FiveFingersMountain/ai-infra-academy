import Link from "next/link";
import type { Metadata } from "next";
import "./camp.css";
import campModules from "@/content/workbuddy-camp-modules.json";
import testimonials from "@/content/workbuddy-camp-testimonials.json";

export const metadata: Metadata = {
  title: "WorkBuddy 实战营 · 3 天 AI 办公实战营",
  description:
    "3 天，从 AI 小白到 AI 办公高手。带走 10 个可直接复用的工作流模板，每个模板配验证清单和常见错误库。",
};

const lessonSlugs = [
  ["competitive-analysis", "weekly-report", "quality-verification"],
  ["meeting-notes", "proposal-outline", "data-analysis"],
  ["workflow-map", "batch-generation", "template-library"],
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
  ["教学逻辑", "工具正向教（先讲功能再讲应用）", "场景倒推（从工作场景切入）"],
  ["交付物", "视频 + PDF 讲义", "三件套（提示词 + 验证清单 + 错误库）"],
  ["质量保障", "强调 AI 多强大", "教「如何检查 AI 输出」"],
  ["学习形式", "录播单向输出，完课率 <15%", "直播带练 + 作业批改，完课率 >70%"],
  ["持续价值", "一次性交付，课程结束就完了", "6 个月模板更新 + 社群答疑"],
];

const faqs = [
  {
    q: "我完全没用过 AI，能跟上吗？",
    a: "课程从零基础开始。Day 1 会带你完成第一个完整的 AI 工作流，不需要编程基础，会复制粘贴文字就能开始。",
  },
  {
    q: "学完真的能提效吗？",
    a: "课程训练可复用的工作流和验证方法。效果取决于你的基础和投入，不承诺固定提效比例。但 15 个模板和 10 个验证清单，可以覆盖 80% 的常见办公场景。",
  },
  {
    q: "和其他 AI 课程有什么区别？",
    a: "大多数课程教工具功能或零散技巧。这门课从工作场景倒推，每个场景配三件套：提示词模板 + 验证清单 + 常见错误库。学完带走的不是笔记，是可以直接复用的工作资产。",
  },
  {
    q: "是录播还是直播？",
    a: "3 天直播带练，每天有 3 小时实时互动（含实操练习和作业批改）。如果错过直播，可以看回放。",
  },
  {
    q: "课程结束后还能获得支持吗？",
    a: "购买后 6 个月内免费获取新增场景模板和案例更新。同时加入校友社群，遇到问题可以随时交流。",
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
            <p className="camp-eyebrow">WorkBuddy 实战营 · ¥2,980</p>
            <h1>
              3 天，从 AI 小白
              <br />
              到 AI 办公高手
            </h1>
            <p className="camp-hero-sub">
              带走 <strong>10 个可直接复用的工作流模板</strong>
              ，每个配验证清单和常见错误库，学完就能用。
            </p>
            <div className="camp-hero-actions">
              <Link href="#pricing" className="btn btn-primary">
                查看班期与报名 →
              </Link>
              <Link href="#curriculum" className="btn btn-ghost">
                查看课程安排
              </Link>
            </div>
            <dl className="camp-hero-stats">
              <div>
                <dt>3 天</dt>
                <dd>直播带练</dd>
              </div>
              <div>
                <dt>10 个</dt>
                <dd>工作流模板</dd>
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
            <div className="camp-card-header">一个完整任务的闭环</div>
            <div className="camp-card-body">
              <p className="camp-card-label">任务</p>
              <div className="camp-card-code">
                老板说：「下午给我一份竞品分析报告」，你只有 3 小时。
              </div>
              <p className="camp-card-label">AI 返回</p>
              <div className="camp-card-code">
                竞品对比表.xlsx · 差异分析.md · 结论段落.txt
              </div>
              <p className="camp-card-label">你带走</p>
              <ul className="camp-card-checklist">
                <li>✓ 竞品分析模板（可直接复用）</li>
                <li>✓ 数据验证清单（防编造数字）</li>
                <li>✓ 常见错误库（避开 3 个大坑）</li>
              </ul>
            </div>
          </aside>
        </div>
      </section>

      {/* Pain Points */}
      <section className="camp-section camp-pain">
        <div className="container">
          <div className="camp-section-heading">
            <p className="camp-overline">先对号入座</p>
            <h2>你是不是也遇到了？</h2>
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
            <h2>不是教你用工具，而是给你一套能带走的方法。</h2>
          </div>
          <div className="camp-diff-table-wrap">
            <table className="camp-diff-table">
              <caption>WorkBuddy 实战营与其他 AI 课程的区别</caption>
              <thead>
                <tr>
                  <th scope="col">维度</th>
                  <th scope="col">大多数课程</th>
                  <th scope="col">WorkBuddy 实战营</th>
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
            <h2>每天 3 小时，由浅入深。</h2>
            <p>每个模块都是一节完整课程：场景 → 步骤 → 模板 → 验证清单 → 练习。</p>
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

      {/* Testimonials */}
      <section className="camp-section camp-testimonials">
        <div className="container">
          <div className="camp-section-heading">
            <p className="camp-overline">学员反馈</p>
            <h2>他们学完的真实变化。</h2>
          </div>
          <div className="camp-testimonial-grid">
            {testimonials.testimonials.map((t) => (
              <article className="camp-testimonial-card" key={t.id}>
                <p className="camp-testimonial-role">
                  {t.avatar} {t.name} · {t.role}
                </p>
                <div className="camp-testimonial-before">
                  <span>学习前</span>
                  <p>{t.before}</p>
                </div>
                <div className="camp-testimonial-after">
                  <span>学习后</span>
                  <p>{t.after}</p>
                </div>
                <p className="camp-testimonial-metric">{t.highlight}</p>
              </article>
            ))}
          </div>
          <div className="camp-testimonial-stats">
            {[
              ["每周节省 6-10 小时", "平均节省时间"],
              ["效率提升 50-80%", "平均效率提升"],
              ["95% 学员推荐", "学员推荐率"],
              ["89% 完课率", "直播完课率"],
            ].map(([v, k]) => (
              <div key={k}>
                <strong>{v}</strong>
                <span>{k}</span>
              </div>
            ))}
          </div>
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
                <li>3 天直播带练（9 个模块）</li>
                <li>15 个可复用模板</li>
                <li>10 份验证清单</li>
                <li>常见错误库（30+ 条）</li>
                <li>作业批改与反馈</li>
                <li>6 个月模板更新</li>
                <li>校友答疑社群</li>
              </ul>
              <Link href="/login?next=checkout/camp-personal" className="btn btn-primary camp-price-cta">
                报名个人版 →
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
              <Link href="/login?next=checkout/camp-team" className="btn btn-primary camp-price-cta">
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
          <h2>3 天后，带走你的第一套 AI 工作流。</h2>
          <p>
            从第一个竞品分析任务开始，到一套能反复用的个人 AI 系统。直播带练 + 作业批改，报名后当天可看课程大纲。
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
