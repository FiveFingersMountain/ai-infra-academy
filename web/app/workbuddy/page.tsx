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
  { n: "02", title: "从第 0 章开始，每天 1-2 章", body: "每天约 1.5-2 小时。每章先读导读卡，再看图，再跟着做。" },
  { n: "03", title: "每章结尾做小练习", body: "练习只用几分钟，但能确认你真学会了，而不是看会了。" },
  { n: "04", title: "三天后验收三件套", body: "用第 10 章的复盘清单 + 5 题自测收尾，再沉淀 3 条自己的模板。" },
];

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
              <a className="btn btn-primary btn-lg" href={wb.ctaPrimary.href} download>
                {wb.ctaPrimary.label} ↓
              </a>
              <Link className="btn btn-ghost btn-lg" href={wb.ctaSecondary.href}>
                {wb.ctaSecondary.label} →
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
        <p className="ac-muted" style={{ marginBottom: 26 }}>
          每章按统一体例编排：导读卡（学完你能 / 前置准备）→ 流程图 → 跟着做 → 小结与练习。点击章节展开正文。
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
                  <details className="wb-lesson" key={id}>
                    <summary>
                      <span className="wb-lesson-no">{CHAPTER[id]}</span>
                      <div>
                        <h4>{u.title}</h4>
                        <p>{u.objective}</p>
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

      {/* DOWNLOAD */}
      <section className="wb-download" id="download">
        <div className="container">
          <div>
            <p className="ac-eyebrow">FREE DOWNLOAD KIT</p>
            <h2>整套讲义，打包带走。</h2>
            <p className="ac-muted">
              12 章书式讲义 + 12 张场景卡 + 模板库 + 指令话术手册 + 验收清单，一次下载，离线可用。
            </p>
            <ul className="wb-download-files">
              {wb.download.files.map((f) => (
                <li key={f.name}>
                  <b>{f.name}</b>
                  <span>{f.desc}</span>
                </li>
              ))}
            </ul>
            <a className="btn btn-primary btn-lg" href={wb.download.zip} download>
              下载 WorkBuddy 三天讲义包（{wb.download.sizeMB}）↓
            </a>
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
