import "./course-standard.css";
import "./chapter-delivery.css";
import type { Metadata } from "next";
import Link from "next/link";
import {LocalCourseNotice} from "./components/local-course-notice";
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
export const metadata: Metadata = {
  title: { default: "JINBEI Academy｜把 AI 原理变成工程作品", template: "%s | JINBEI Academy" },
  description: "按底层硬件、算子、推理框架、训练框架、Agent 平台与应用组织的 AI 工程课程。先读真实样课，再用实验与项目建立能力。",
};
const nav = [{href:"/curriculum",label:"课程地图"},{href:"/courses",label:"全部课程"},{href:"/instructors",label:"讲师团队"},{href:"/workspaces",label:"实战环境"},{href:"/learn",label:"我的学习"}];
function Brand(){return <Link href="/" className="brand" aria-label="JINBEI Academy 首页"><span className="ac-brand-mark" aria-hidden="true">J</span><span>JINBEI<span className="brand-accent">AI ENGINEERING ACADEMY</span></span></Link>;}
export default function RootLayout({children}:{children:React.ReactNode}){
return <html lang="zh-CN"><body className="theme-light"><div className="ai-ambient" aria-hidden="true"/><a href="#main-content" className="ac-skip">跳到正文</a><header className="site-header"><div className="container header-inner"><Brand/><nav aria-label="主导航">{nav.map(n=><Link className="nav-link" key={n.href} href={n.href}>{n.label}</Link>)}<Link href="/courses#samples" className="ac-nav-cta">免费体验 ↗</Link></nav><details className="ac-mobile-menu"><summary>菜单 ≡</summary><nav aria-label="移动端导航">{nav.map(n=><Link className="nav-link" key={n.href} href={n.href}>{n.label}</Link>)}<Link href="/assessment" className="nav-link">免费测评</Link><Link href="/courses#samples" className="ac-nav-cta">免费体验 ↗</Link></nav></details></div></header><main id="main-content"><LocalCourseNotice/>{children}</main><footer className="site-footer"><div className="container"><div className="ac-footer-grid"><div><Brand/><p className="ac-footer-copy">把复杂的 AI 系统讲清楚，把工程能力练扎实。<br/>从一个能复查的实验，走向一个能交付的作品。</p></div><div className="ac-footer-links"><div><b>开始学习</b><Link href="/courses">全部课程</Link><Link href="/courses#samples">免费样课</Link><Link href="/workspaces">实战环境</Link><Link href="/assessment">能力测评</Link></div><div><b>了解我们</b><Link href="/instructors">讲师团队</Link><Link href="/methodology">教学方法与依据</Link><Link href="/projects">作品验收标准</Link><Link href="/about">关于与联系</Link><Link href="/purchase-guide">购买与服务说明</Link></div></div></div><div className="ac-footer-bottom"><span>© 2026 JINBEI AI Infra Academy</span><span>非学历教育 · 非职业资格认证 · 学习效果因人而异</span></div></div></footer></body></html>;
}
