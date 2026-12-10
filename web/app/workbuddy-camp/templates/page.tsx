import Link from "next/link";
import type { Metadata } from "next";
import { getAllTemplates, getTemplatesByDay } from "@/lib/camp-templates";
import "./templates.css";

export const metadata: Metadata = {
  title: "课程模板库 - WorkBuddy 3 天 AI 办公实战营",
  description:
    "15 个可直接复用的 AI 工作流模板，每个配验证清单和常见错误库。覆盖会议、文档、数据三大场景。",
};

const dayColors: Record<number, string> = {
  1: "#0f62fe",
  2: "#e67e22",
  3: "#27ae60",
};

const dayLabels: Record<number, string> = {
  1: "Day 1 · 建立 AI 工作习惯",
  2: "Day 2 · 场景化工作流实战",
  3: "Day 3 · 系统化与自动化",
};

export default function TemplatesPage() {
  const grouped = getTemplatesByDay();

  return (
    <div className="tmpl-page">
      {/* Header */}
      <header className="tmpl-header">
        <Link href="/workbuddy-camp" className="tmpl-back">
          ← 返回实战营
        </Link>
        <h1>课程模板库</h1>
        <p>
          15 个经过验证的 AI 工作流模板，覆盖 3 天课程的所有模块。
          <br />
          每个模板包含：场景描述、完整提示词、变量说明、验证清单、常见错误和示例。
        </p>
      </header>

      {/* Template groups */}
      {[1, 2, 3].map((day) => {
        const templates = grouped.get(day) ?? [];
        const color = dayColors[day];
        return (
          <section key={day} className="tmpl-day">
            <div className="tmpl-day-heading">
              <span
                className="tmpl-day-badge"
                style={{ background: color }}
              >
                {dayLabels[day]}
              </span>
              <span className="tmpl-day-count">{templates.length} 个模板</span>
            </div>

            <div className="tmpl-grid">
              {templates.map((t) => (
                <Link
                  key={t.id}
                  href={`/workbuddy-camp/templates/${t.id}`}
                  className="tmpl-card"
                >
                  <div className="tmpl-card-top">
                    <span className="tmpl-card-cat">{t.category}</span>
                    <span className="tmpl-card-module">{t.moduleName}</span>
                  </div>
                  <h3 className="tmpl-card-title">{t.name}</h3>
                  <p className="tmpl-card-scenario">{t.scenario}</p>
                  <div className="tmpl-card-meta">
                    <span>✓ {t.validation_checklist.length} 条验证</span>
                    <span>⚠ {t.common_mistakes.length} 个常见错误</span>
                  </div>
                  <div className="tmpl-card-arrow">查看详情 →</div>
                </Link>
              ))}
            </div>
          </section>
        );
      })}

      {/* Footer CTA */}
      <footer className="tmpl-footer">
        <h2>想系统学习这些模板的使用方法？</h2>
        <p>
          3 天直播带练，手把手教你把模板融入日常工作。
        </p>
        <div className="tmpl-footer-actions">
          <Link href="/workbuddy-camp" className="tmpl-btn-primary">
            查看课程详情 →
          </Link>
          <Link href="/workbuddy" className="tmpl-btn-ghost">
            先试免费课
          </Link>
        </div>
      </footer>
    </div>
  );
}
