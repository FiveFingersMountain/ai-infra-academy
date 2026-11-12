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
            <Link href="/courses" className="btn btn-primary">
              浏览课程
            </Link>
            <Link href="/courses/agent-rag-101" className="btn btn-ghost">
              免费试听 →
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
