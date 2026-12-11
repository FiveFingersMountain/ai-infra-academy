import "./course-standard.css";
import "./chapter-delivery.css";
import type { Metadata } from "next";
import Link from "next/link";
import {LocalCourseNotice} from "./components/local-course-notice";
import { BrandMark } from "./components/brand-mark";
import "./globals.css";
import "./academy.css";
import "./curriculum.css";
import "./system-stories.css";
import "./curriculum-map.css";
import "./trustworthy-lesson.css";
import "./workbuddy.css";
import "./architecture.css";
import "./light-theme.css";
import "./ai-ambient.css";
import "./learning-paths.css";
import "./brand.css";
export const metadata: Metadata = {
  applicationName: "HoBel AI Academy",
  title: { default: "HoBel AI Academy｜AI 入门、应用项目与专业工程课程", template: "%s | HoBel AI Academy" },
  description: "从 WorkBuddy 办公入门，到可复用的应用项目，再到推理、训练与 AI 基础设施专业课程。按当前能力和目标选择起点。",
  openGraph: { siteName: "HoBel AI Academy", type: "website", locale: "zh_CN" },
};
const nav = [{href:"/courses",label:"选课程"},{href:"/#learning-levels",label:"学习路线"},{href:"/instructors",label:"讲师团队"},{href:"/workspaces",label:"实战环境"},{href:"/learn",label:"我的学习"}];
function Brand(){return <Link href="/" className="brand" aria-label="HoBel AI Academy 首页"><span className="ac-brand-mark"><BrandMark/></span><span className="brand-wordmark">HoBel<span className="brand-accent">AI ACADEMY</span></span></Link>;}
export default function RootLayout({children}:{children:React.ReactNode}){
return <html lang="zh-CN"><body className="theme-light"><div className="ai-ambient" aria-hidden="true"/><a href="#main-content" className="ac-skip">跳到正文</a><header className="site-header"><div className="container header-inner"><Brand/><nav aria-label="主导航">{nav.map(n=><Link className="nav-link" key={n.href} href={n.href}>{n.label}</Link>)}<Link href="/workbuddy-camp" className="ac-nav-cta">WorkBuddy 实战营</Link></nav><details className="ac-mobile-menu"><summary>菜单 ≡</summary><nav aria-label="移动端导航">{nav.map(n=><Link className="nav-link" key={n.href} href={n.href}>{n.label}</Link>)}<Link href="/assessment" className="nav-link">免费测评</Link><Link href="/workbuddy-camp" className="ac-nav-cta">WorkBuddy 实战营</Link></nav></details></div></header><main id="main-content"><LocalCourseNotice/>{children}</main><footer className="site-footer"><div className="container"><div className="ac-footer-grid"><div><Brand/><p className="ac-footer-copy">从 AI 办公入门，到应用项目和专业工程实训。</p></div><div className="ac-footer-links"><div><b>开始学习</b><Link href="/courses">全部课程</Link><Link href="/workbuddy">WorkBuddy 入门</Link><Link href="/courses#applied">应用项目</Link><Link href="/courses#samples">专业级样课</Link><Link href="/workspaces">实战环境</Link><Link href="/assessment">能力测评</Link></div><div><b>了解我们</b><Link href="/instructors">讲师团队</Link><Link href="/methodology">教学方法与依据</Link><Link href="/projects">作品验收标准</Link><Link href="/about">关于与联系</Link><Link href="/purchase-guide">购买与服务说明</Link></div></div></div><div className="ac-footer-bottom"><span>© 2026 HoBel AI Academy · 宏贝智创科技有限公司</span><span>非学历教育 · 非职业资格认证 · 学习效果因人而异</span></div></div></footer></body></html>;
}
