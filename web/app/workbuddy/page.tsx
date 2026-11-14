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

const consoleLines = [
  { tag: "TASK", text: "把这份销售流水整理成月度报表，标出异常，并做 5 页汇报。" },
  { tag: "PLAN", text: "① 清洗数据 ② 统计与异常检测 ③ 生成图表 ④ 输出汇报大纲" },
  { tag: "RUN", text: "正在执行 ② 统计与异常检测 … 已完成 4/5 个步骤" },
  { tag: "DELIVER", text: "销售报表.xlsx · 异常说明.md · 月度汇报.pptx" },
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

      {/* 3-DAY PATH */}
      <section className="wb-path container" id="path">
        <p className="ac-eyebrow">YOUR 3-DAY PATH</p>
        <h2>三天，从第一次下指令到独立交付。</h2>
        <div className="wb-days">
          {wb.days.map((d, i) => (
            <article className={`wb-day wb-day-${i + 1}`} key={d.day}>
              <span className="wb-day-no">DAY {d.day} · {d.minutes}</span>
              <h3>{d.theme}</h3>
              <p className="wb-day-goal">{d.goal}</p>
              <div className="wb-day-facts">
                <span>当天带走</span>
                {d.deliverable}
              </div>
              <ol className="wb-day-lessons">
                {d.lessons.map((id) => (
                  <li key={id}>{units[id].title}</li>
                ))}
              </ol>
            </article>
          ))}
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

      {/* LESSONS */}
      <section className="wb-lessons container" id="lessons">
        <p className="ac-eyebrow">FULL LESSONS · FREE TO READ</p>
        <h2>十二节讲义，现在就读。</h2>
        <p className="ac-muted" style={{ marginBottom: 26 }}>
          先读讲义，再下载整套资料包。每节都可以直接照着做，不需要编程基础。
        </p>
        {wb.modules.map((m, mi) => (
          <details className="wb-module" key={m.title} open={mi === 0}>
            <summary>
              <div>
                <h3>{m.title}</h3>
              </div>
              <small>{m.units.length} 节</small>
            </summary>
            <div className="wb-module-units">
              {m.units.map((id) => {
                const u = units[id];
                return (
                  <details className="wb-lesson" key={id}>
                    <summary>
                      <h4>{u.title}</h4>
                      <p>{u.objective}</p>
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
              3 天讲义 + 12 张场景卡 + 5 类模板 + 指令话术手册，一次下载，离线可用。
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
