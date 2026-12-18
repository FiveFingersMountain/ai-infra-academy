import "./course-standard.css";
import "./chapter-delivery.css";
import type { Metadata } from "next";
import Link from "next/link";
import {LocalCourseNotice} from "./components/local-course-notice";
import { BrandMark } from "./components/brand-mark";
import { DigitalSupport } from "./components/digital-support";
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
import "./hobel-experience.css";
import "./digital-support.css";
export const metadata: Metadata = {
  applicationName: "HoBel AI Academy",
  manifest: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/manifest.webmanifest`,
  appleWebApp: { capable: true, title: "HoBel 运维", statusBarStyle: "black-translucent" },
  title: { default: "HoBel AI Academy｜AI 入门、应用项目与专业工程课程", template: "%s | HoBel AI Academy" },
  description: "从 AI 办公入门、岗位工作流到知识库、推理、训练和算力平台。试做样课，按成果与先修选课，了解企业培训与作品验收。",
  openGraph: { siteName: "HoBel AI Academy", type: "website", locale: "zh_CN" },
};
const nav = [{href:"/courses",label:"选课程"},{href:"/#learning-levels",label:"学习路线"},{href:"/course-materials",label:"课程海报"},{href:"/instructors",label:"讲师团队"},{href:"/workspaces",label:"实战环境"},{href:"/learn",label:"我的学习"}];
function Brand(){return <Link href="/" className="brand" aria-label="HoBel AI Academy 首页"><span className="ac-brand-mark"><BrandMark/></span><span className="brand-wordmark">HoBel<span className="brand-accent">AI ACADEMY</span></span></Link>;}
export default function RootLayout({children}:{children:React.ReactNode}){
return <html lang="zh-CN"><body className="theme-light"><div className="ai-ambient" aria-hidden="true"/><a href="#main-content" className="ac-skip">跳到正文</a><header className="site-header"><div className="container header-inner"><Brand/><nav aria-label="主导航">{nav.map(n=><Link className="nav-link" key={n.href} href={n.href}>{n.label}</Link>)}<Link href="/teams" className="ac-nav-cta">团队培训</Link></nav><details className="ac-mobile-menu"><summary>菜单 ≡</summary><nav aria-label="移动端导航">{nav.map(n=><Link className="nav-link" key={n.href} href={n.href}>{n.label}</Link>)}<Link href="/assessment" className="nav-link">免费测评</Link><Link href="/teams" className="ac-nav-cta">团队培训</Link></nav></details></div></header><main id="main-content"><LocalCourseNotice/>{children}</main><footer className="site-footer"><div className="container"><div className="ac-footer-grid"><div><Brand/><p className="ac-footer-copy">从 AI 办公入门，到应用项目和专业工程实训。</p></div><div className="ac-footer-links"><div><b>开始学习</b><Link href="/courses">全部课程</Link><Link href="/workbuddy">WorkBuddy 入门</Link><Link href="/courses#applied">应用项目</Link><Link href="/courses#samples">专业级样课</Link><Link href="/workspaces">实战环境</Link><Link href="/assessment">能力测评</Link></div><div><b>了解我们</b><Link href="/instructors">讲师团队</Link><Link href="/methodology">教学方法与依据</Link><Link href="/projects">作品验收标准</Link><Link href="/teams">团队培训</Link><Link href="/about">关于与联系</Link><Link href="/support">客服与课程咨询</Link><Link href="/purchase-guide">购买与服务说明</Link></div></div></div><div className="ac-footer-bottom"><span>© 2026 HoBel AI Academy · 宏贝智创科技有限公司</span><span>非学历教育 · 非职业资格认证 · 学习效果因人而异</span></div></div></footer><DigitalSupport/></body></html>;
}
