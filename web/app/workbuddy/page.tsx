import { CourseBrief } from "@/app/components/course-brief";
import { officeGuide } from "@/lib/course-directory";
import Link from "next/link";
import type { Metadata } from "next";
import { Markdown } from "@/lib/markdown";
import wb from "@/content/workbuddy.json";

export const metadata: Metadata = {
  title: wb.title,
  description: wb.subtitle,
};

type Unit = { title: string; minutes: number; objective: string; body: string };
const units = wb.units as Record<string, Unit>;

// 书籍式章号：与 bookify_workbuddy.py 的章节划分保持一致。
const CHAPTER: Record<string, string> = {
  "wb-overview": "导言 · 第 0 章",
  "wb-day1-up": "第 1 章",
  "wb-day1-first": "第 2 章",
  "wb-day2-docs": "第 3 章",
  "wb-day2-sheets": "第 4 章",
  "wb-day3-flow": "第 5 章",
  "wb-day3-quality": "第 6 章",
  "wb-scenarios": "第 7 章",
  "wb-templates": "第 8 章",
  "wb-playbook": "第 9 章",
  "wb-review": "第 10 章",
  "wb-quickref": "附录",
};

const route = [
  { label: "导言", detail: "第 0 章 · 这本书怎么用", day: "" },
  { label: "Day 1 · 上手", detail: "第 1-2 章 · 跑通第一个任务", day: "DAY 1" },
  { label: "Day 2 · 场景", detail: "第 3-4 章 · 文档 / 表格 / PPT", day: "DAY 2" },
  { label: "Day 3 · 精通", detail: "第 5-6 章 · 拆解 / 并行 / 质量", day: "DAY 3" },
  { label: "工具库", detail: "第 7-9 章 · 场景 / 模板 / 话术", day: "" },
  { label: "验收", detail: "第 10 章 · 复盘与自测", day: "" },
];

const consoleLines = [
  { tag: "TASK", text: "把这份销售流水整理成月度报表，标出异常，并做 5 页汇报。" },
  { tag: "PLAN", text: "① 清洗数据 ② 统计与异常检测 ③ 生成图表 ④ 输出汇报大纲" },
  { tag: "RUN", text: "正在执行 ② 统计与异常检测 … 已完成 4/5 个步骤" },
  { tag: "DELIVER", text: "销售报表.xlsx · 异常说明.md · 月度汇报.pptx" },
];

const howToRead = [
  { n: "01", title: "下载讲义包", body: "页面底部的下载按钮，6 份文件一次拿走，离线也能看。" },
  { n: "02", title: "从第 0 章开始，每天 1-2 章", body: "每天约 1.5-2 小时。每章先看案例，再看流程图，然后跟着做。" },
  { n: "03", title: "每章结尾做小练习", body: "练习只用几分钟，但能确认你真学会了，而不是看会了。" },
  { n: "04", title: "三天后验收三件套", body: "用第 10 章的复盘清单 + 5 题自测收尾，再沉淀 3 条自己的模板。" },
];

const workCases = [
  {
    icon: "📄",
    kind: "weekly" as const,
    role: "运营 · 小王",
    task: "周报数据散在三个表里",
    before: "手动整理 1 小时，还常漏统计口径",
    after: "AI 出初稿，她只改结论，10 分钟交差",
  },
  {
    icon: "🧾",
    kind: "resume" as const,
    role: "HR · 小李",
    task: "一次筛 40 份简历",
    before: "逐份看到眼酸，容易漏硬性条件",
    after: "AI 出对比表，她只看关键列",
  },
  {
    icon: "📈",
    kind: "sales" as const,
    role: "销售 · 小张",
    task: "周报全靠回忆",
    before: "汇报前翻半天聊天记录",
    after: "AI 从跟进表生成，风险一目了然",
  },
];

const workSteps = [
  { title: "你说清楚任务", body: "大白话，说清要干什么" },
  { title: "它拆成步骤", body: "自动规划执行顺序" },
  { title: "它动手执行", body: "读文件、调工具、写内容" },
  { title: "它交付文件", body: "文档 / 表格 / PPT" },
  { title: "你验收把关", body: "检查、修改、确认" },
];

function CaseArt({ kind }: { kind: "weekly" | "resume" | "sales" }) {
  const box = "wb-case-art";
  if (kind === "weekly") {
    return (
      <svg className={box} viewBox="0 0 260 92" role="img" aria-label="散乱的表格和笔记，变成一份整齐的周报">
        <g transform="translate(12 10)">
          <rect x="2" y="6" width="32" height="42" rx="4" fill="#24304a" transform="rotate(-7 18 27)" />
          <rect x="14" y="2" width="32" height="42" rx="4" fill="#2d3b57" transform="rotate(5 30 23)" />
          <rect x="26" y="8" width="32" height="42" rx="4" fill="#354568" transform="rotate(12 42 29)" />
        </g>
        <path d="M92 46h34" stroke="#22d3ee" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M120 40l7 6-7 6" stroke="#22d3ee" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <g transform="translate(150 6)">
          <rect x="0" y="0" width="62" height="76" rx="6" fill="#e9eef8" />
          <rect x="9" y="12" width="44" height="5" rx="2.5" fill="#a8b4cc" />
          <rect x="9" y="24" width="44" height="3" rx="1.5" fill="#c3cbdc" />
          <rect x="9" y="32" width="36" height="3" rx="1.5" fill="#c3cbdc" />
          <rect x="9" y="40" width="44" height="3" rx="1.5" fill="#c3cbdc" />
          <rect x="9" y="48" width="26" height="3" rx="1.5" fill="#c3cbdc" />
          <rect x="9" y="58" width="22" height="10" rx="2" fill="#22d3ee" />
        </g>
        <text x="10" y="86" fill="#7c8ba6" fontSize="9">表格 · 笔记 · 聊天</text>
        <text x="150" y="86" fill="#4ade80" fontSize="9">周报.docx ✓</text>
      </svg>
    );
  }
  if (kind === "resume") {
    return (
      <svg className={box} viewBox="0 0 260 92" role="img" aria-label="一叠简历，变成一张对比表">
        <g transform="translate(20 6)">
          {[0, 1, 2, 3].map((i) => (
            <g key={i} transform={`translate(${i * 6} ${i * 8}) rotate(${i * 3 - 4} 22 28)`}>
              <rect width="44" height="56" rx="4" fill={["#24304a", "#2d3b57", "#354568", "#3d4f76"][i]} />
              <circle cx="11" cy="13" r="5" fill="#5a6f96" />
              <rect x="21" y="9" width="15" height="3" rx="1.5" fill="#5a6f96" />
              <rect x="9" y="27" width="26" height="2.4" rx="1.2" fill="#4a5f85" />
              <rect x="9" y="34" width="20" height="2.4" rx="1.2" fill="#4a5f85" />
            </g>
          ))}
        </g>
        <path d="M92 46h34" stroke="#22d3ee" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M120 40l7 6-7 6" stroke="#22d3ee" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <g transform="translate(150 12)">
          <rect x="0" y="0" width="66" height="62" rx="4" fill="#e9eef8" />
          <rect x="0" y="0" width="66" height="15" rx="4" fill="#cfd8ea" />
          {[0, 1, 2, 3].map((r) => (
            <g key={r}>
              <rect x="6" y={22 + r * 10} width="16" height="4" rx="2" fill="#a8b4cc" />
              <rect x="26" y={22 + r * 10} width="12" height="4" rx="2" fill="#c3cbdc" />
              <rect x="42" y={22 + r * 10} width="18" height="4" rx="2" fill={r === 0 ? "#4ade80" : "#c3cbdc"} />
            </g>
          ))}
        </g>
        <text x="20" y="86" fill="#7c8ba6" fontSize="9">40 份简历</text>
        <text x="150" y="86" fill="#4ade80" fontSize="9">对比表.xlsx ✓</text>
      </svg>
    );
  }
  return (
    <svg className={box} viewBox="0 0 260 92" role="img" aria-label="零散的聊天记录，变成一张有图表的销售周报">
      <g transform="translate(14 14)">
        <path d="M0 8a8 8 0 018-8h44a8 8 0 018 8v20a8 8 0 01-8 8H24l-10 8v-8H8a8 8 0 01-8-8z" fill="#2d3b57" />
        <rect x="10" y="12" width="30" height="3" rx="1.5" fill="#6c82a8" />
        <rect x="10" y="20" width="22" height="3" rx="1.5" fill="#6c82a8" />
      </g>
      <path d="M92 46h34" stroke="#22d3ee" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M120 40l7 6-7 6" stroke="#22d3ee" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <g transform="translate(152 8)">
        <rect x="0" y="0" width="60" height="66" rx="5" fill="#101724" stroke="#24304a" />
        <rect x="8" y="36" width="9" height="20" rx="2" fill="#22d3ee" />
        <rect x="23" y="26" width="9" height="30" rx="2" fill="#818cf8" />
        <rect x="38" y="16" width="9" height="40" rx="2" fill="#4ade80" />
        <path d="M8 12h40" stroke="#24304a" strokeWidth="2" strokeLinecap="round" />
      </g>
      <text x="14" y="88" fill="#7c8ba6" fontSize="9">聊天 · 跟进记录</text>
      <text x="152" y="88" fill="#4ade80" fontSize="9">销售周报 ✓</text>
    </svg>
  );
}

function StepIcon({ i }: { i: number }) {
  const paths = [
    <path key="0" d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-7l-5 4v-4H6a2 2 0 0 1-2-2z" fill="currentColor" />,
    <g key="1" fill="currentColor">
      <rect x="4" y="5" width="16" height="2.4" rx="1.2" />
      <rect x="4" y="10.8" width="16" height="2.4" rx="1.2" />
      <rect x="4" y="16.6" width="16" height="2.4" rx="1.2" />
    </g>,
    <g key="2" fill="currentColor">
      <circle cx="12" cy="12" r="3.6" />
      {[0, 45, 90, 135].map((a) => (
        <rect key={a} x="11" y="2.5" width="2" height="4" rx="1" transform={`rotate(${a} 12 12)`} />
      ))}
    </g>,
    <g key="3">
      <path d="M6 3h7l5 5v13H6z" fill="currentColor" opacity="0.9" />
      <path d="M13 3v5h5" fill="#0b1118" />
    </g>,
    <g key="4">
      <circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M8 12l3 3 5-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </g>,
  ];
  return <svg className="wb-step-icon" viewBox="0 0 24 24" aria-hidden="true">{paths[i]}</svg>;
}

export default function WorkBuddyPage() {
  return (
    <div className="wb">
      {/* HERO */}
      <section className="wb-hero">
        <div className="container">
          <div>
            <p className="ac-eyebrow wb-eyebrow">{wb.heroEyebrow}</p>
            <h1>
              {wb.heroHeadlineA}
              <br />
              <span>{wb.heroHeadlineB}</span>
            </h1>
            <p className="wb-lede">{wb.heroLede}</p>
            <div className="wb-hero-actions">
              <Link className="btn btn-primary btn-lg" href={wb.ctaPrimary.href}>
                {wb.ctaPrimary.label} →
              </Link>
              <Link className="btn btn-ghost btn-lg" href={wb.ctaSecondary.href}>
                {wb.ctaSecondary.label}
              </Link>
            </div>
            <ul className="wb-hero-proof">
              {wb.outcomes.map((o) => (
                <li key={o}>{o}</li>
              ))}
            </ul>
          </div>

          <div className="wb-hero-console" aria-label="WorkBuddy 任务执行示意">
            <div className="wb-console-top" aria-hidden="true">
              <i /><i /><i />
            </div>
            {consoleLines.map((l) => (
              <div className="wb-console-line" key={l.tag}>
                <b>{l.tag}</b>
                <div>
                  {l.tag === "DELIVER" ? <span className="dot">✓ </span> : null}
                  {l.text}
                </div>
              </div>
            ))}
          </div>

          <div className="wb-stats">
            {wb.stats.map((s) => (
              <div key={s.v}>
                <strong>{s.k}</strong>
                <span>{s.v}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
      <CourseBrief brief={officeGuide} />

      {/* ROUTE MAP */}
      <section className="wb-route container" id="path">
        <p className="ac-eyebrow">THE ROUTE MAP · 全书主线</p>
        <h2>一条主线：上手 → 场景 → 精通 → 三件套。</h2>
        <p className="ac-muted" style={{ marginBottom: 30 }}>
          这不像课程堆砌，而是一本书：每一章都有目标、案例、可抄指令和练习，前一章的产出就是后一章的输入。
        </p>
        <div className="wb-route-strip" aria-label="全书主线图">
          {route.map((r) => (
            <div className="wb-route-node" key={r.label}>
              {r.day ? <span className="wb-route-day">{r.day}</span> : <span className="wb-route-day wb-route-day-ghost">—</span>}
              <b>{r.label}</b>
              <small>{r.detail}</small>
            </div>
          ))}
          <div className="wb-route-end">
            <span>最终带走</span>
            <b>周报 + 数据表<br />+ 汇报 PPT</b>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="wb-flow">
        <div className="container">
          <p className="ac-eyebrow">HOW IT WORKS · 它是怎么干活的</p>
          <h2>五个动作，从一句话到一份文件。</h2>
          <ol className="wb-flow-track">
            {workSteps.map((s, i) => (
              <li key={s.title}>
                <span className="wb-flow-no">{String(i + 1).padStart(2, "0")}</span>
                <span className="wb-flow-ico">
                  <StepIcon i={i} />
                </span>
                <b>{s.title}</b>
                <small>{s.body}</small>
              </li>
            ))}
          </ol>
          <p className="wb-flow-note">
            <b>你只动手两次</b>：第 1 步说清任务，第 5 步验收结果。中间三步它自己干。
          </p>
        </div>
      </section>

      {/* HOW TO READ */}
      <section className="wb-start">
        <div className="container">
          <p className="ac-eyebrow">HOW TO READ · 这本书怎么读</p>
          <h2>小白 3 分钟上手：四步走完。</h2>
          <div className="wb-start-grid">
            {howToRead.map((s) => (
              <article key={s.n}>
                <span>{s.n}</span>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* REAL WORK CASES */}
      <section className="wb-cases">
        <div className="container">
          <p className="ac-eyebrow">REAL WORK · REAL RESULTS</p>
          <h2>这三个场景，学完你也能这样干。</h2>
          <div className="wb-case-grid">
            {workCases.map((c) => (
              <article key={c.role}>
                <CaseArt kind={c.kind} />
                <header>
                  <b aria-hidden="true">{c.icon}</b>
                  <span>{c.role}</span>
                </header>
                <h3>{c.task}</h3>
                <div className="wb-case-row wb-case-before">
                  <span>以前</span>
                  <p>{c.before}</p>
                </div>
                <div className="wb-case-row wb-case-after">
                  <span>学完</span>
                  <p>{c.after}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* DELIVERABLES */}
      <section className="wb-deliverables">
        <div className="container">
          <p className="ac-eyebrow">WHAT YOU TAKE AWAY · 三件套</p>
          <h2>三天后，你会带这三样走。</h2>
          <div className="wb-docs">
            <article className="wb-doc wb-doc-report">
              <header><i /><i /><i /><span>WEEKLY REPORT</span></header>
              <div><b>本周工作周报</b><p>完成 / 进行中 / 风险三栏，结论先行</p></div>
            </article>
            <article className="wb-doc wb-doc-sheet">
              <header><i /><i /><i /><span>SALES TABLE</span></header>
              <div><b>清洗分析后的数据表</b><p>统计口径清晰，异常有说明，图表可复算</p></div>
            </article>
            <article className="wb-doc wb-doc-deck">
              <header><i /><i /><i /><span>REVIEW DECK</span></header>
              <div><b>汇报 PPT</b><p>大纲 → 单页要点 → 统一美化，附讲稿</p></div>
            </article>
          </div>
        </div>
      </section>

      {/* VALUE PROPS */}
      <section className="wb-value">
        <div className="container wb-value-grid">
          {wb.valueProps.map((v) => (
            <article key={v.title}>
              <h3>{v.title}</h3>
              <p>{v.body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* BOOK TOC / LESSONS */}
      <section className="wb-lessons container" id="lessons">
        <p className="ac-eyebrow">TABLE OF CONTENTS · 章节目录</p>
        <h2>十二个章节，现在就读。</h2>
        <p className="ac-muted" style={{ marginBottom: 18 }}>
          每章统一体例：🎯 输入→输出样例 → 🖼 流程图 → 👣 一步一步做 → 🧪 本章自测 → ✅ 小结 → ✍️ 练习。点击章节展开正文。
        </p>
        <p className="wb-lessons-note">
          功能细节以官方文档为准：
          <a href="https://www.workbuddy.cn/docs" target="_blank" rel="noreferrer">workbuddy.cn/docs</a>
        </p>
        {wb.modules.map((m, mi) => (
          <details className="wb-module" key={m.title} open={mi === 0}>
            <summary>
              <div>
                <h3>{m.title}</h3>
              </div>
              <small>{m.units.length} 节 · {m.units.reduce((s, id) => s + units[id].minutes, 0)} 分钟</small>
            </summary>
            <div className="wb-module-units">
              {m.units.map((id) => {
                const u = units[id];
                return (
                  <details className="wb-lesson" key={id} open={id === "wb-overview"}>
                    <summary>
                      <span className="wb-lesson-no">{CHAPTER[id]}</span>
                      <div>
                        <h4>{u.title}</h4>
                        <p>{u.objective}</p>
                        <span className="wb-lesson-badges">
                          {u.body.includes("本章样例") ? <em>🎯 样例</em> : null}
                          {u.body.includes("course-quiz") ? <em>🧪 自测</em> : null}
                          <em>✅ 小结</em>
                          <em>✍️ 练习</em>
                        </span>
                      </div>
                      <small>{u.minutes} 分钟</small>
                    </summary>
                    <article className="lesson-article">
                      {u.body ? (
                        <Markdown source={u.body} />
                      ) : (
                        <p className="ac-muted">讲义正文正在整理中。</p>
                      )}
                    </article>
                  </details>
                );
              })}
            </div>
          </details>
        ))}
      </section>

      {/* SCENARIOS */}
      <section className="wb-scenarios">
        <div className="container">
          <p className="ac-eyebrow">12 OFFICE SCENARIOS</p>
          <h2>覆盖你日常大部分的文档、表格与汇报。</h2>
          <div className="wb-scenarios-grid">
            {wb.scenarios.map((s) => (
              <article key={s.n}>
                <span>{s.n}</span>
                <h3>{s.title}</h3>
                <p>{s.pain}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="wb-faq">
        <div className="container">
          <p className="ac-eyebrow">BEFORE YOU START</p>
          <h2>开始前，先看这几个问题。</h2>
          {wb.faqs.map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="container paths-section wb-path-next">
        <h2>准备做一个完整项目？</h2>
        <p>用新的材料练习把会议纪要变成行动清单，或从销售明细写出可核对的周报。</p>
        <Link href="/courses#applied" className="paths-link">进入应用级项目 →</Link>
      </section>

      {/* DOWNLOAD */}
      <section className="wb-download" id="download">
        <div className="container">
          <div>
            <p className="ac-eyebrow">COURSE KIT · 报名后获取</p>
            <h2>整套讲义，报名后打包带走。</h2>
            <p className="ac-muted">
              报名 WorkBuddy 实战营后，随课获取 12 章书式讲义（每章含样例 + 自测）+ 讲师指南 + 12 张场景卡 + 模板库 + 指令话术手册 + 验收清单，一次下载，离线可用。
            </p>
            <ul className="wb-download-files">
              {wb.download.files.map((f) => (
                <li key={f.name}>
                  <b>{f.name}</b>
                  <span>{f.desc}</span>
                </li>
              ))}
            </ul>
            <Link className="btn btn-primary btn-lg" href="/workbuddy-camp#pricing">
              报名实战营，获取全部讲义 →
            </Link>
          </div>
          <div className="wb-kit-visual" aria-hidden="true">
            <div>
              <strong>🧰</strong>
              <span>WORKBUDDY STARTER KIT</span>
            </div>
          </div>
        </div>
      </section>

      <p className="wb-disclaimer">{wb.disclaimer}</p>
    </div>
  );
}
