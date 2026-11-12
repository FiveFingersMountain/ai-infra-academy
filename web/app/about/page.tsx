import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "关于我们" };

export default function AboutPage() {
  return <section className="container" style={{ maxWidth: 800, padding: "64px 24px" }}>
    <p className="tag">从原理到工程实践</p>
    <h1 style={{ margin: "20px 0" }}>JINBEI AI Infra Academy</h1>
    <p style={{ color: "var(--text-dim)", lineHeight: 1.9 }}>面向希望系统学习 AI 工程的开发者，围绕 Agent、RAG 和大模型基础设施，提供项目驱动的课程与实践材料。</p>
    <div className="panel" style={{ marginTop: 28 }}>
      <h2>你将在这里学习什么</h2>
      <p style={{ margin: "16px 0", lineHeight: 1.9 }}>理解模型调用与工具协作，构建可验证的检索链路，并学习部署、可观测性和运行成本管理。通过课程目录选择适合自己的学习阶段，先试听，再决定是否购买。</p>
      <Link href="/courses" className="btn btn-primary">浏览课程与试听</Link>
    </div>
    <p style={{ color: "var(--text-dim)" }}>网站目前处于开发验证阶段。开发沙箱支付不会实际扣款，正式课程服务与支付开通情况以实际发布信息为准。</p>
  </section>;
}
