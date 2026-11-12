import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "学习指南" };

const guides = [
  { title: "Agent：从一次模型调用到任务执行", body: "先理解输入、工具调用和状态管理，再用一个边界明确的小任务验证完整流程。记录工具失败时的处理方式，避免只验证理想路径。" },
  { title: "RAG：先建立评测集，再调整检索", body: "整理真实问题和参考资料，分别观察是否检索到关键内容、回答是否引用依据。将切分、检索和生成分开分析，才能找到需要改进的环节。" },
  { title: "AI Infra：让服务可以被观察", body: "从请求延迟、错误类型、输入输出规模开始建立运行记录。优化之前先测量基线，再比较调整对质量、速度和资源使用的影响。" },
];

export default function BlogPage() {
  return <section className="container" style={{ maxWidth: 850, padding: "64px 24px" }}>
    <h1>学习指南</h1>
    <p style={{ color: "var(--text-dim)", margin: "16px 0 32px" }}>从三个工程问题出发，选择你的实践方向。</p>
    {guides.map((guide) => <article className="panel" key={guide.title}>
      <h2 style={{ fontSize: 21 }}>{guide.title}</h2>
      <p style={{ color: "var(--text-dim)", lineHeight: 1.9, marginTop: 16 }}>{guide.body}</p>
    </article>)}
    <Link href="/courses" className="btn btn-primary">找到对应的实战课程</Link>
  </section>;
}
