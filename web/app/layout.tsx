import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "JINBEI AI Infra Academy — Agent / RAG / AI Infra 实战课程",
    template: "%s | JINBEI AI Infra Academy",
  },
  description:
    "体系化学习 AI Agent、RAG、大模型基础设施。真实项目实战、源码级讲解、社群答疑。试听免费。",
};

const NAV_ITEMS = [
  { href: "/courses", label: "课程" },
  { href: "/assessment", label: "免费测评" },
  { href: "/blog", label: "文章" },
  { href: "/about", label: "关于" },
  { href: "/learn", label: "学习中心" },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>
        <header className="site-header">
          <div className="container header-inner">
            <Link href="/" className="brand">
              JINBEI <span className="brand-accent">Academy</span>
            </Link>
            <nav>
              {NAV_ITEMS.map((item) => (
                <Link key={item.href} href={item.href} className="nav-link">
                  {item.label}
                </Link>
              ))}
              {/* 静态招生页：web/public/enroll/index.html，由 Next 直接以 /enroll/ 提供 */}
              <a href="/enroll/" className="nav-link">
                课程体系
              </a>
            </nav>
          </div>
        </header>
        <main>{children}</main>
        <footer className="site-footer">
          <div className="container">
            <p>© 2026 JINBEI AI Infra Academy · 让每个人都能体系化掌握 AI 工程</p>
            <p className="footer-fine">
              <Link href="/about">关于我们</Link> · <a href="https://beian.miit.gov.cn" target="_blank" rel="noreferrer">ICP 备案号（上线前填写）</a>
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
