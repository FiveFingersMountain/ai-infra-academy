import { Markdown } from "@/lib/markdown";
import Link from "next/link";

type Unit = { title: string; minutes: number; objective: string; body: string };
type Stat = { k: string; v: string };
type ValueProp = { title: string; body: string };
type Scenario = { n: string; title: string; pain: string };
type Day = { day: number; theme: string; goal: string; deliverable: string; minutes: string; lessons: string[] };
type Module = { title: string; kind: string; units: string[] };
type DownloadFile = { name: string; desc: string };
type Download = { zip: string; sizeMB: string; files: DownloadFile[] };
type CTA = { label: string; href: string };

interface CourseData {
  slug: string;
  title: string;
  subtitle: string;
  heroEyebrow: string;
  heroHeadlineA: string;
  heroHeadlineB: string;
  heroLede: string;
  ctaPrimary: CTA;
  ctaSecondary: CTA;
  stats: Stat[];
  valueProps: ValueProp[];
  audience: string[];
  outcomes: string[];
  days: Day[];
  modules: Module[];
  units: Record<string, Unit>;
  scenarios: Scenario[];
  faqs: [string, string][];
  download: Download;
  disclaimer: string;
}

const CHAPTER_LABELS: Record<string, Record<string, string>> = {
  "wb-analytics": {
    "an-overview": "导言", "an-read": "第 1 章", "an-clean": "第 2 章", "an-stats": "第 3 章",
    "an-anomaly": "第 4 章", "an-viz": "第 5 章", "an-report": "第 6 章", "an-dashboard": "第 7 章",
    "an-pitfalls": "第 8 章", "an-review": "复盘",
  },
  "wb-automation": {
    "au-overview": "导言", "au-flow": "第 1 章", "au-schedule": "第 2 章", "au-multi": "第 3 章",
    "au-connectors": "第 4 章", "au-trigger": "第 5 章", "au-skill": "第 6 章", "au-monitor": "第 7 章",
    "au-team": "第 8 章", "au-review": "复盘",
  },
  "wb-ppt": {
    "pt-overview": "导言", "pt-audience": "第 1 章", "pt-story": "第 2 章", "pt-outline": "第 3 章",
    "pt-single": "第 4 章", "pt-data": "第 5 章", "pt-design": "第 6 章", "pt-script": "第 7 章",
    "pt-iterate": "第 8 章", "pt-review": "复盘",
  },
  "wb-writing": {
    "wr-overview": "导言", "wr-structure": "第 1 章", "wr-long": "第 2 章", "wr-proposal": "第 3 章",
    "wr-report": "第 4 章", "wr-email": "第 5 章", "wr-content": "第 6 章", "wr-edit": "第 7 章",
    "wr-style": "第 8 章", "wr-review": "复盘",
  },
  "wb-agents": {
    "ag-overview": "导言", "ag-concept": "第 1 章", "ag-skill": "第 2 章", "ag-knowledge": "第 3 章",
    "ag-rules": "第 4 章", "ag-wechat": "第 5 章", "ag-workflow": "第 6 章", "ag-team": "第 7 章",
    "ag-ops": "第 8 章", "ag-review": "复盘",
  },
};

export function IntermediateCoursePage({ data }: { data: CourseData }) {
  const units = data.units;
  const chapterLabels = CHAPTER_LABELS[data.slug] || {};

  return (
    <div className="wb">
      {/* HERO */}
      <section className="wb-hero">
        <div className="container">
          <div>
            <p className="ac-eyebrow wb-eyebrow">{data.heroEyebrow}</p>
            <h1>
              {data.heroHeadlineA}
              <br />
              <span>{data.heroHeadlineB}</span>
            </h1>
            <p className="wb-lede">{data.heroLede}</p>
            <div className="wb-hero-actions">
              <Link className="btn btn-primary btn-lg" href={data.ctaPrimary.href}>
                {data.ctaPrimary.label} →
              </Link>
              <Link className="btn btn-ghost btn-lg" href={data.ctaSecondary.href}>
                {data.ctaSecondary.label}
              </Link>
            </div>
            <ul className="wb-hero-proof">
              {data.outcomes.map((o) => (
                <li key={o}>{o}</li>
              ))}
            </ul>
          </div>

          <div className="wb-hero-console" aria-label="课程学习路径示意">
            <div className="wb-console-top" aria-hidden="true">
              <i /><i /><i />
            </div>
            {data.days.map((d) => (
              <div className="wb-console-line" key={d.day}>
                <b>DAY {String(d.day).padStart(2, "0")}</b>
                <div>{d.theme} · {d.goal}</div>
              </div>
            ))}
          </div>

          <div className="wb-stats">
            {data.stats.map((s) => (
              <div key={s.v}>
                <strong>{s.k}</strong>
                <span>{s.v}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3-DAY ROADMAP */}
      <section className="wb-value">
        <div className="container">
          <p className="ac-eyebrow">THE ROUTE MAP · 学习路线</p>
          <h2>五天路线：从入门到独立应用。</h2>
          <div className="wb-days" style={{ marginTop: 30 }}>
            {data.days.map((d) => (
              <div className="wb-day" key={d.day}>
                <span className="wb-day-no">DAY {String(d.day).padStart(2, "0")}</span>
                <h3>{d.theme}</h3>
                <p className="wb-day-goal">{d.goal}</p>
                <div className="wb-day-facts">
                  <span>带走成果</span>
                  {d.deliverable}
                </div>
                <ul className="wb-day-lessons">
                  {d.lessons.map((l) => (
                    <li key={l}>{units[l]?.title || l}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* VALUE PROPS */}
      <section className="wb-value">
        <div className="container wb-value-grid">
          {data.valueProps.map((v) => (
            <article key={v.title}>
              <h3>{v.title}</h3>
              <p>{v.body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* AUDIENCE */}
      <section className="wb-cases">
        <div className="container">
          <p className="ac-eyebrow">WHO IS IT FOR · 适合谁</p>
          <h2>这些岗位的职场人，学完马上能用。</h2>
          <div className="wb-case-grid" style={{ gridTemplateColumns: `repeat(${Math.min(data.audience.length, 5)}, 1fr)` }}>
            {data.audience.map((a) => (
              <article key={a} style={{ textAlign: "center", padding: "28px 20px" }}>
                <h3 style={{ fontSize: 17 }}>{a}</h3>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* LESSONS / TOC */}
      <section className="wb-lessons container" id="lessons">
        <p className="ac-eyebrow">TABLE OF CONTENTS · 章节目录</p>
        <h2>完整章节，现在就读。</h2>
        <p className="ac-muted" style={{ marginBottom: 18 }}>
          每章统一体例：🎯 案例开场 → 🖼 流程图 → 👣 分步教学 → 🧪 自测 → ✅ 小结 → ✍️ 练习。
        </p>
        {data.modules.map((m, mi) => (
          <details className="wb-module" key={m.title} open={mi === 0}>
            <summary>
              <div>
                <h3>{m.title}</h3>
              </div>
              <small>{m.units.length} 节 · {m.units.reduce((s, id) => s + (units[id]?.minutes || 0), 0)} 分钟</small>
            </summary>
            <div className="wb-module-units">
              {m.units.map((id) => {
                const u = units[id];
                if (!u) return null;
                return (
                  <details className="wb-lesson" key={id}>
                    <summary>
                      <span className="wb-lesson-no">{chapterLabels[id] || id}</span>
                      <div>
                        <h4>{u.title}</h4>
                        <p>{u.objective}</p>
                        <span className="wb-lesson-badges">
                          {u.body?.includes("本章样例") ? <em>🎯 样例</em> : null}
                          {u.body?.includes("course-quiz") ? <em>🧪 自测</em> : null}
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
      {data.scenarios.length > 0 && (
        <section className="wb-scenarios">
          <div className="container">
            <p className="ac-eyebrow">SCENARIOS · 实战场景</p>
            <h2>覆盖你最常遇到的真实工作场景。</h2>
            <div className="wb-scenarios-grid">
              {data.scenarios.map((s) => (
                <article key={s.n}>
                  <span>{s.n}</span>
                  <h3>{s.title}</h3>
                  <p>{s.pain}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* FAQ */}
      <section className="wb-faq">
        <div className="container">
          <p className="ac-eyebrow">FAQ · 常见问题</p>
          <h2>开始前，先看这几个问题。</h2>
          {data.faqs.map(([q, a]) => (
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
            <p className="ac-eyebrow">COURSE KIT · 报名后获取</p>
            <h2>整套讲义，报名后打包带走。</h2>
            <p className="ac-muted">
              报名后获取完整讲义包，一次下载，离线可用。
            </p>
            <ul className="wb-download-files">
              {data.download.files.map((f) => (
                <li key={f.name}>
                  <b>{f.name}</b>
                  <span>{f.desc}</span>
                </li>
              ))}
            </ul>
            <Link className="btn btn-primary btn-lg" href={data.ctaPrimary.href}>
              {data.ctaPrimary.label} →
            </Link>
          </div>
          <div className="wb-kit-visual" aria-hidden="true">
            <div>
              <strong>📚</strong>
              <span>{data.title.toUpperCase()} COURSE KIT</span>
            </div>
          </div>
        </div>
      </section>

      <p className="wb-disclaimer">{data.disclaimer}</p>
    </div>
  );
}
