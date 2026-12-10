import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getTemplate, getAllTemplates } from "@/lib/camp-templates";
import "../templates.css";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return getAllTemplates().map((t) => ({ slug: t.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const template = getTemplate(slug);
  if (!template) return { title: "模板未找到" };
  return {
    title: `${template.name} - WorkBuddy 实战营`,
    description: template.scenario,
  };
}

export default async function TemplateDetailPage({ params }: Props) {
  const { slug } = await params;
  const template = getTemplate(slug);
  if (!template) notFound();

  const allTemplates = getAllTemplates();
  const currentIndex = allTemplates.findIndex((t) => t.id === slug);
  const prev = currentIndex > 0 ? allTemplates[currentIndex - 1] : null;
  const next =
    currentIndex < allTemplates.length - 1
      ? allTemplates[currentIndex + 1]
      : null;

  const dayColors: Record<number, string> = {
    1: "#0f62fe",
    2: "#e67e22",
    3: "#27ae60",
  };

  return (
    <article className="tmpl-detail-page">
      {/* Breadcrumb */}
      <nav className="tmpl-detail-breadcrumb">
        <Link href="/workbuddy-camp">实战营</Link>
        <span> / </span>
        <Link href="/workbuddy-camp/templates">模板库</Link>
        <span> / </span>
        <span className="tmpl-detail-breadcrumb-current">
          {template.name}
        </span>
      </nav>

      {/* Header */}
      <header className="tmpl-detail-header">
        <div className="tmpl-detail-tags">
          <span
            className="tmpl-detail-day-tag"
            style={{ background: dayColors[template.day] }}
          >
            Day {template.day} · {template.dayTitle}
          </span>
          <span className="tmpl-detail-module-tag">{template.moduleName}</span>
          <span className="tmpl-detail-cat-tag">{template.category}</span>
        </div>
        <h1>{template.name}</h1>
        <div className="tmpl-detail-scenario">
          <span className="tmpl-detail-scenario-label">📌 使用场景</span>
          <p>{template.scenario}</p>
        </div>
      </header>

      {/* Main Content */}
      <div className="tmpl-detail-content">
        {/* Prompt Template */}
        <section className="tmpl-detail-section">
          <h2>
            <span className="tmpl-detail-section-icon">💬</span>
            完整提示词
          </h2>
          <p className="tmpl-detail-section-desc">
            复制以下提示词，粘贴到你常用的 AI 工具中（ChatGPT、Claude、WorkBuddy 等），替换变量即可使用。
          </p>
          <div className="tmpl-detail-prompt-box">
            <pre className="tmpl-detail-prompt">{template.prompt_template}</pre>
          </div>
        </section>

        {/* Variables */}
        {template.variables && template.variables.length > 0 && (
          <section className="tmpl-detail-section">
            <h2>
              <span className="tmpl-detail-section-icon">🔧</span>
              需要替换的变量
            </h2>
            <div className="tmpl-detail-variables">
              {template.variables.map((v, i) => (
                <div key={i} className="tmpl-detail-variable">
                  <code className="tmpl-detail-var-name">{`{{${v}}}`}</code>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Validation Checklist */}
        <section className="tmpl-detail-section">
          <h2>
            <span className="tmpl-detail-section-icon">✅</span>
            验证清单
          </h2>
          <p className="tmpl-detail-section-desc">
            AI 输出后，逐项检查以下内容。全部通过才能直接使用。
          </p>
          <ul className="tmpl-detail-checklist">
            {template.validation_checklist.map((item, i) => (
              <li key={i}>
                <span className="tmpl-detail-check-icon">☐</span>
                {item}
              </li>
            ))}
          </ul>
        </section>

        {/* Common Mistakes */}
        <section className="tmpl-detail-section">
          <h2>
            <span className="tmpl-detail-section-icon">⚠️</span>
            常见错误与修正
          </h2>
          <p className="tmpl-detail-section-desc">
            这些是新手最容易踩的坑。提前了解可以节省大量返工时间。
          </p>
          <div className="tmpl-detail-mistakes">
            {template.common_mistakes.map((m, i) => (
              <div key={i} className="tmpl-detail-mistake-card">
                <div className="tmpl-detail-mistake-header">
                  <span className="tmpl-detail-mistake-num">
                    错误 {i + 1}
                  </span>
                  <span className="tmpl-detail-mistake-title">
                    {m.mistake}
                  </span>
                </div>
                {m.why_bad && (
                  <div className="tmpl-detail-mistake-why">
                    <strong>为什么不行：</strong>
                    {m.why_bad}
                  </div>
                )}
                <div className="tmpl-detail-mistake-fix">
                  <strong>正确做法：</strong>
                  {m.fix}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Examples */}
        {(template.example_input || template.example_output) && (
          <section className="tmpl-detail-section">
            <h2>
              <span className="tmpl-detail-section-icon">📝</span>
              使用示例
            </h2>
            {template.example_input && (
              <div className="tmpl-detail-example">
                <h3>输入</h3>
                <pre className="tmpl-detail-example-box">
                  {template.example_input}
                </pre>
              </div>
            )}
            {template.example_output && (
              <div className="tmpl-detail-example">
                <h3>输出</h3>
                <pre className="tmpl-detail-example-box">
                  {template.example_output}
                </pre>
              </div>
            )}
          </section>
        )}
      </div>

      {/* Navigation */}
      <nav className="tmpl-detail-nav">
        {prev ? (
          <Link
            href={`/workbuddy-camp/templates/${prev.id}`}
            className="tmpl-detail-nav-link tmpl-detail-nav-prev"
          >
            <span className="tmpl-detail-nav-dir">← 上一个</span>
            <span className="tmpl-detail-nav-title">{prev.name}</span>
          </Link>
        ) : (
          <div />
        )}
        {next ? (
          <Link
            href={`/workbuddy-camp/templates/${next.id}`}
            className="tmpl-detail-nav-link tmpl-detail-nav-next"
          >
            <span className="tmpl-detail-nav-dir">下一个 →</span>
            <span className="tmpl-detail-nav-title">{next.name}</span>
          </Link>
        ) : (
          <Link
            href="/workbuddy-camp"
            className="tmpl-detail-nav-link tmpl-detail-nav-next"
          >
            <span className="tmpl-detail-nav-dir">返回课程 →</span>
            <span className="tmpl-detail-nav-title">查看报名详情</span>
          </Link>
        )}
      </nav>
    </article>
  );
}
