import Link from "next/link";
import { Suspense } from "react";
import { formatPrice, listCourses } from "@/lib/api";

const VALUE_PROPS = [
  {
    icon: "🎯",
    title: "真实项目驱动",
    body: "每个课程都围绕一个可运行的生产级项目：多模型路由、RAG 系统、Agent 平台。学完带走的是代码和架构能力，不是笔记。",
  },
  {
    icon: "🔍",
    title: "源码级深度",
    body: "带你看真实开源项目（Nexent、openjiuwen）的内部实现：路由策略、状态机、权限模型。知其所以然。",
  },
  {
    icon: "🧭",
    title: "体系化路径",
    body: "从 LLM API 到 Agent 框架到推理 infra，一条进阶路线。每章配作业与源码，社群答疑陪跑到结业。",
  },
];

export default function HomePage() {
  return (
    <>
      <section className="hero">
        <div className="container">
          <h1>
            体系化掌握
            <br />
            <span className="hero-accent">AI Agent · RAG · Infra</span>
          </h1>
          <p className="hero-sub">
            从调用 API 到构建生产级 AI 系统。真实开源项目源码级讲解，
            每一章都可运行、可复用、可写进简历。
          </p>
          <div className="hero-actions">
            <Link href="/assessment" className="btn btn-primary">
              10 分钟免费测评 →
            </Link>
            <Link href="/courses" className="btn btn-ghost">
              浏览课程
            </Link>
          </div>
        </div>
      </section>

      <section className="value-props container">
        {VALUE_PROPS.map((prop) => (
          <div key={prop.title} className="value-card">
            <div className="value-icon">{prop.icon}</div>
            <h3>{prop.title}</h3>
            <p>{prop.body}</p>
          </div>
        ))}
      </section>

      <Suspense fallback={null}>
        <SkillTree />
      </Suspense>

      <Suspense fallback={<FeaturedSkeleton />}>
        <FeaturedCourses />
      </Suspense>

      <section className="cta-band">
        <div className="container">
          <h2>从第一行代码到生产级 AI 系统</h2>
          <p>第一章免费试听，感受源码级讲解的密度。</p>
          <Link href="/courses" className="btn btn-primary btn-lg">
            开始学习
          </Link>
        </div>
      </section>
    </>
  );
}

/* ---------------- Skill tree (L0→L3) + audience paths ---------------- */

const TREE_LEVELS = [
  { key: "L3", name: "树冠 · 作品与面试", body: "capstone、压测报告、故障演练、答辩 —— 拿得出手的作品", courses: "u3 / u4 / p2 / p3 / p4" },
  { key: "L2", name: "方向 · 四选一", body: "推理服务 / 训练 Infra / 算力平台 / AI 应用工程", courses: "u3 / u4 / p1 / p2 / p3 / p4" },
  { key: "L1", name: "树干 · AI 工程通识", body: "Transformer 机制、PyTorch、推理与训练流程、云原生、性能成本", courses: "g2 / u2 / 全部进阶前置" },
  { key: "L0", name: "根系 · 数字底座", body: "Python、Linux、Git、网络、开发环境 —— 一切课程的门槛", courses: "g2 / u2" },
];

const PATHS = [
  { label: "高考生 / 家长", steps: ["专业地图 g1 ¥99 起", "先修营 g2 4 周", "开学接 u2"], href: "/courses/g1-major-map" },
  { label: "大学生 / 转行", steps: ["免费测评 u1", "底座营 u2 8 周", "实战就业营 u3 12 周"], href: "/assessment" },
  { label: "在职工程师", steps: ["推理优化专题 p1 4 周", "系统班 p2/p3 10 周", "训练营 p4 需面试"], href: "/courses/p1-inference-specialty" },
];

async function SkillTree() {
  return (
    <section className="container featured" style={{ paddingTop: 8 }}>
      <div className="section-head">
        <h2>能力树 · 你的成长路径</h2>
        <Link href="/courses" className="see-all">完整课程体系 →</Link>
      </div>
      <p style={{ color: "var(--text-dim)", margin: "0 0 24px", fontSize: 14 }}>
        一棵树（L0 → L3），三种剪枝。每一级都「能做什么」可验证，不做纸面知识。
      </p>

      <div className="tree-ladder">
        {TREE_LEVELS.map((lv) => (
          <div key={lv.key} className={`tree-node ${lv.key === "L0" ? "tree-root" : ""}`}>
            <div className="tree-key">{lv.key}</div>
            <div className="tree-body">
              <b>{lv.name}</b>
              <span>{lv.body}</span>
              <em>对应课程：{lv.courses}</em>
            </div>
          </div>
        ))}
      </div>

      <div className="path-cards">
        {PATHS.map((p) => (
          <Link key={p.label} href={p.href} className="path-card">
            <h4>{p.label}</h4>
            <ol>
              {p.steps.map((s, i) => <li key={i}>{s}</li>)}
            </ol>
            <span className="path-cta">查看路线 →</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function FeaturedSkeleton() {
  return (
    <section className="container featured">
      <div className="section-head">
        <h2>精选课程</h2>
      </div>
      <div className="course-grid">
        {[1, 2, 3].map((i) => (
          <div key={i} className="course-card" style={{ opacity: 0.4 }}>
            <div className="course-cover" />
            <div className="course-body">
              <h3>加载中…</h3>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

async function FeaturedCourses() {
  const courses = await listCourses();
  const featured = courses?.slice(0, 3) ?? [];

  return (
    <section className="container featured">
      <div className="section-head">
        <h2>精选课程</h2>
        <Link href="/courses" className="see-all">
          查看全部 →
        </Link>
      </div>
      {featured.length > 0 ? (
        <div className="course-grid">
          {featured.map((course) => (
            <Link key={course.id} href={`/courses/${course.slug}`} className="course-card">
              <div className="course-cover" />
              <div className="course-body">
                <h3>{course.title}</h3>
                <p>{course.subtitle}</p>
                <div className="course-meta">
                  <span className="price">{formatPrice(course.price_cents)}</span>
                  <span className="difficulty">{course.difficulty}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <p className="empty-hint">课程即将上线，先去公众号看免费内容 →</p>
      )}
    </section>
  );
}
