import Link from "next/link";
import type { Metadata } from "next";
import "./camp.css";

export const metadata: Metadata = {
  title: "WorkBuddy 3 天 AI 办公实战营",
  description:
    "3 天，从 AI 小白到 AI 办公高手。带走 10 个可直接复用的工作流模板，每个模板配验证清单和常见错误库。",
};

const curriculum = [
  {
    day: "Day 1",
    title: "建立 AI 工作习惯",
    duration: "3 小时",
    color: "camp-day-1",
    modules: [
      {
        name: "AI 办公认知重构",
        desc: "从「让 AI 替你干活」到「人机协作」，建立正确预期。",
        takeaway: "竞品分析模板 + 验证清单",
      },
      {
        name: "第一个 AI 工作流",
        desc: "从任务拆解到结果验证，跑通完整的 5 步流程。",
        takeaway: "周报模板 + 验证清单",
      },
      {
        name: "质量验证方法",
        desc: "让 AI 自检 + 人工抽查，确保输出可以直接用。",
        takeaway: "质量验证模板 + 自检提示词",
      },
    ],
  },
  {
    day: "Day 2",
    title: "场景化工作流实战",
    duration: "3 小时",
    color: "camp-day-2",
    modules: [
      {
        name: "会议场景工作流",
        desc: "从录音到纪要、行动清单、跟进邮件，全链路 AI。",
        takeaway: "会议纪要模板 + 跟进邮件模板",
      },
      {
        name: "文档场景工作流",
        desc: "需求澄清 → 大纲生成 → 初稿 → 验证 → 改写。",
        takeaway: "方案大纲模板 + 写作检查清单",
      },
      {
        name: "数据场景工作流",
        desc: "数据清洗 → 指标计算 → 洞察生成 → 可视化。",
        takeaway: "数据分析模板 + 洞察生成提示词",
      },
    ],
  },
  {
    day: "Day 3",
    title: "系统化与自动化",
    duration: "3 小时",
    color: "camp-day-3",
    modules: [
      {
        name: "工作流串联",
        desc: "梳理 10 个高频场景，为每个场景建立 AI 工作流。",
        takeaway: "个人 AI 工作流地图 + 优先级建议",
      },
      {
        name: "批量处理技巧",
        desc: "模板 + 变量替换，100 封个性化邮件只要 10 分钟。",
        takeaway: "批量生成模板 + 变量替换提示词",
      },
      {
        name: "个人 AI 系统搭建",
        desc: "建立模板库、验证清单库和错误库，持续迭代。",
        takeaway: "个人 AI 模板库 + 更新机制",
      },
    ],
  },
];

const deliverables = [
  { name: "竞品分析模板", category: "市场分析" },
  { name: "周报模板", category: "日常汇报" },
  { name: "质量验证模板", category: "通用" },
  { name: "会议纪要模板", category: "会议" },
  { name: "跟进邮件模板", category: "会议" },
  { name: "方案大纲模板", category: "文档" },
  { name: "写作检查清单", category: "文档" },
  { name: "数据分析模板", category: "数据" },
  { name: "洞察生成提示词", category: "数据" },
  { name: "个人 AI 工作流地图", category: "系统化" },
  { name: "批量生成模板", category: "效率" },
  { name: "变量替换提示词", category: "效率" },
  { name: "个人 AI 模板库结构", category: "知识管理" },
  { name: "自检提示词", category: "质量" },
  { name: "复盘模板", category: "持续优化" },
];

const testimonials = [
  {
    role: "产品经理 · 3 年经验",
    before: "每周写周报要 2 小时，盯着空白文档不知道从哪开始。",
    after: "现在 30 分钟搞定，质量还更好。领导说我的周报比以前清晰多了。",
    metric: "从 2 小时 → 30 分钟",
  },
  {
    role: "中层管理者 · 带 8 人团队",
    before: "想让团队用 AI，但不知道怎么落地，怕大家用错了出问题。",
    after: "学完把模板分享给团队，现在整个部门的会议纪要和行动清单都走 AI 工作流。",
    metric: "团队效率提升约 40%",
  },
  {
    role: "自由职业者 · 内容创业",
    before: "每天要发 50 封客户邮件，手动写个性化开头，经常发错名字。",
    after: "用批量生成模板，10 分钟搞定 50 封邮件，再也没有发错过。",
    metric: "从半天 → 10 分钟",
  },
];

const faqs: [string, string][] = [
  [
    "我完全没用过 AI，能跟上吗？",
    "课程从零基础开始。Day 1 会带你完成第一个完整的 AI 工作流，不需要编程基础，会复制粘贴文字就能开始。",
  ],
  [
    "学完真的能提效吗？",
    "课程训练可复用的工作流和验证方法。效果取决于你的基础和投入，不承诺固定提效比例。但 15 个模板和 10 个验证清单，可以覆盖 80% 的常见办公场景。",
  ],
  [
    "和其他 AI 课程有什么区别？",
    "大多数课程教工具功能或零散技巧。这门课从工作场景倒推，每个场景配三件套：提示词模板 + 验证清单 + 常见错误库。学完带走的不是笔记，是可以直接复用的工作资产。",
  ],
  [
    "是录播还是直播？",
    "3 天直播带练，每天有 3 小时实时互动（含实操练习和作业批改）。如果错过直播，可以看回放。",
  ],
  [
    "课程结束后还能获得支持吗？",
    "购买后 6 个月内免费获取新增场景模板和案例更新。同时加入校友社群，遇到问题可以随时交流。",
  ],
  [
    "如何退款？",
    "开课前 48 小时可全额退款。开课后不支持退款，但可以把名额转让给其他人。具体规则以订单协议为准。",
  ],
];

export default function WorkBuddyCampPage() {
  return (
    <div className="camp-page">
      {/* ===== Hero ===== */}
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
              带走 <strong>15 个可直接复用的工作流模板</strong>，每个配验证清单和常见错误库。
              <br />
              学完不是「听过」，是「会做」。
            </p>
            <div className="camp-hero-actions">
              <Link href="#pricing" className="btn btn-primary">
                查看班期与报名 <span aria-hidden="true">→</span>
              </Link>
              <Link href="/workbuddy" className="btn btn-ghost">
                先试免费课
              </Link>
            </div>
            <dl className="camp-hero-stats">
              <div>
                <dt>时长</dt>
                <dd>3 天 × 3 小时</dd>
              </div>
              <div>
                <dt>模板</dt>
                <dd>15 个</dd>
              </div>
              <div>
                <dt>验证清单</dt>
                <dd>10 份</dd>
              </div>
              <div>
                <dt>持续更新</dt>
                <dd>6 个月</dd>
              </div>
            </dl>
          </div>
          <div className="camp-hero-card" aria-label="课程交付物预览">
            <div className="camp-card-header">
              <span>Day 1 · 模块 2 示例</span>
            </div>
            <div className="camp-card-body">
              <p className="camp-card-label">提示词模板</p>
              <pre className="camp-card-code">{`【角色】职场写作专家
【任务】把本周工作整理成周报

【输入材料】
- 更新了客户回访表，完成 8 次回访
- 报价模板整理到第二版，等主管确认
- 下周拟跟进 2 个续约意向客户

【输出要求】
按「已完成」「待确认」「下周计划」分栏
保留原始数字，缺项标「待确认」`}</pre>
              <p className="camp-card-label">验证清单</p>
              <ul className="camp-card-checklist">
                <li>✓ 是否突出关键成果（不是罗列任务）</li>
                <li>✓ 是否有数字支撑（「8 次回访」而非「一些回访」）</li>
                <li>✓ 待确认事项是否标注清楚</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ===== Pain Points ===== */}
      <section className="camp-section camp-pain" id="pain">
        <div className="container">
          <div className="camp-section-heading">
            <p className="camp-overline">你是不是也遇到了？</p>
            <h2>学了 AI，但回去还是不会用</h2>
          </div>
          <div className="camp-pain-grid">
            <article className="camp-pain-card">
              <span className="camp-pain-icon" aria-hidden="true">😩</span>
              <h3>学了不会用</h3>
              <p>课上演示很酷，回去面对自己的工作，还是不知道从哪开始。</p>
            </article>
            <article className="camp-pain-card">
              <span className="camp-pain-icon" aria-hidden="true">🐌</span>
              <h3>效率没提升</h3>
              <p>用 AI 反而更慢了，要反复调整结果，不如自己写来得快。</p>
            </article>
            <article className="camp-pain-card">
              <span className="camp-pain-icon" aria-hidden="true">🧩</span>
              <h3>缺乏系统性</h3>
              <p>零散学了很多技巧，工作里还是手动操作，没有可复用的模板。</p>
            </article>
            <article className="camp-pain-card">
              <span className="camp-pain-icon" aria-hidden="true">😰</span>
              <h3>质量不可控</h3>
              <p>AI 生成的东西不敢直接用，怕出错被领导骂，不知道怎么检查。</p>
            </article>
          </div>
        </div>
      </section>

      {/* ===== How We're Different ===== */}
      <section className="camp-section camp-diff" id="difference">
        <div className="container">
          <div className="camp-section-heading">
            <p className="camp-overline">我们的做法不一样</p>
            <h2>场景倒推 + 三件套交付</h2>
            <p>不教工具功能，教你在自己的工作里怎么用。</p>
          </div>
          <div className="camp-diff-table-wrap">
            <table className="camp-diff-table">
              <caption className="sr-only">
                竞品做法与 WorkBuddy 实战营的对比
              </caption>
              <thead>
                <tr>
                  <th scope="col">维度</th>
                  <th scope="col">大多数课程</th>
                  <th scope="col">WorkBuddy 实战营</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">教学逻辑</th>
                  <td>工具正向教：先讲功能再讲应用</td>
                  <td>
                    <strong>场景倒推</strong>：从你的工作场景切入
                  </td>
                </tr>
                <tr>
                  <th scope="row">交付物</th>
                  <td>视频 + PDF 讲义</td>
                  <td>
                    <strong>三件套</strong>：提示词模板 + 验证清单 + 错误库
                  </td>
                </tr>
                <tr>
                  <th scope="row">质量保障</th>
                  <td>强调 AI 多强大</td>
                  <td>
                    教<strong>如何检查 AI 输出</strong>，质量可控
                  </td>
                </tr>
                <tr>
                  <th scope="row">学习形式</th>
                  <td>录播单向输出，完课率 {`<`}15%</td>
                  <td>
                    <strong>直播带练 + 作业批改</strong>，完课率 {`>`}70%
                  </td>
                </tr>
                <tr>
                  <th scope="row">持续价值</th>
                  <td>一次性交付，课程结束就完了</td>
                  <td>
                    <strong>6 个月模板更新</strong> + 校友社群
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ===== Curriculum ===== */}
      <section className="camp-section camp-curriculum" id="curriculum">
        <div className="container">
          <div className="camp-section-heading">
            <p className="camp-overline">3 天课程安排</p>
            <h2>从单点技巧到个人 AI 系统</h2>
          </div>
          <div className="camp-days">
            {curriculum.map((day) => (
              <article className={`camp-day-card ${day.color}`} key={day.day}>
                <header className="camp-day-header">
                  <span className="camp-day-label">{day.day}</span>
                  <h3>{day.title}</h3>
                  <p>{day.duration}</p>
                </header>
                <ul className="camp-day-modules">
                  {day.modules.map((mod) => (
                    <li key={mod.name}>
                      <h4>{mod.name}</h4>
                      <p>{mod.desc}</p>
                      <p className="camp-takeaway">
                        <strong>带走：</strong>
                        {mod.takeaway}
                      </p>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ===== Deliverables ===== */}
      <section className="camp-section camp-deliverables" id="deliverables">
        <div className="container">
          <div className="camp-section-heading">
            <p className="camp-overline">学完带走什么</p>
            <h2>15 个模板 + 10 份验证清单</h2>
            <p>每个模板都可以直接复制到你的工作中使用。</p>
          </div>
          <div className="camp-deliverable-grid">
            {deliverables.map((item, i) => (
              <div className="camp-deliverable-item" key={item.name}>
                <span className="camp-deliverable-num">{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <strong>{item.name}</strong>
                  <span className="camp-deliverable-cat">{item.category}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== Testimonials ===== */}
      <section className="camp-section camp-testimonials" id="testimonials">
        <div className="container">
          <div className="camp-section-heading">
            <p className="camp-overline">学员反馈</p>
            <h2>他们怎么用这套方法</h2>
          </div>
          <div className="camp-testimonial-grid">
            {testimonials.map((t) => (
              <article className="camp-testimonial-card" key={t.role}>
                <p className="camp-testimonial-role">{t.role}</p>
                <div className="camp-testimonial-before">
                  <span>学习前</span>
                  <p>{t.before}</p>
                </div>
                <div className="camp-testimonial-after">
                  <span>学习后</span>
                  <p>{t.after}</p>
                </div>
                <p className="camp-testimonial-metric">{t.metric}</p>
              </article>
            ))}
          </div>
          <p className="camp-footnote">
            以上为内测学员反馈，效果取决于个人基础与投入，不承诺固定提效比例。
          </p>
        </div>
      </section>

      {/* ===== Pricing ===== */}
      <section className="camp-section camp-pricing" id="pricing">
        <div className="container">
          <div className="camp-section-heading">
            <p className="camp-overline">选择适合你的版本</p>
            <h2>班期与价格</h2>
          </div>
          <div className="camp-pricing-grid">
            <article className="camp-price-card">
              <h3>个人版</h3>
              <p className="camp-price-amount">
                <span className="camp-price-original">¥3,980</span>
                <strong>¥2,980</strong>
              </p>
              <p className="camp-price-note">早鸟价 · 限前 30 人</p>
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
                报名个人版 <span aria-hidden="true">→</span>
              </Link>
            </article>
            <article className="camp-price-card camp-price-featured">
              <span className="camp-price-badge">推荐</span>
              <h3>团队版</h3>
              <p className="camp-price-amount">
                <strong>¥15,000</strong>
                <span className="camp-price-unit"> / 10 人</span>
              </p>
              <p className="camp-price-note">含团队复制指南 + 定制场景</p>
              <ul className="camp-price-features">
                <li>个人版全部内容</li>
                <li>团队复制指南（管理者手册）</li>
                <li>1 次定制场景需求沟通</li>
                <li>团队专属答疑（1 小时）</li>
                <li>团队进度看板</li>
                <li>6 个月模板更新</li>
              </ul>
              <Link href="/login?next=checkout/camp-team" className="btn btn-primary camp-price-cta">
                咨询团队版 <span aria-hidden="true">→</span>
              </Link>
            </article>
          </div>
        </div>
      </section>

      {/* ===== FAQ ===== */}
      <section className="camp-section camp-faq" id="faq">
        <div className="container">
          <div className="camp-section-heading">
            <p className="camp-overline">常见问题</p>
            <h2>付款前看清楚</h2>
          </div>
          <div className="camp-faq-list">
            {faqs.map(([q, a]) => (
              <details className="camp-faq-item" key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ===== CTA ===== */}
      <section className="camp-section camp-final-cta">
        <div className="container camp-final-inner">
          <h2>不确定？先试免费课</h2>
          <p>
            WorkBuddy 免费课有完整的办公案例和练习，
            <br />
            可以先体验我们的教学方式，再决定是否报名实战营。
          </p>
          <div className="camp-final-actions">
            <Link href="/workbuddy" className="btn btn-ghost">
              免费学 WorkBuddy
            </Link>
            <Link href="/courses#beginner" className="paths-link">
              查看入门级课程 <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
