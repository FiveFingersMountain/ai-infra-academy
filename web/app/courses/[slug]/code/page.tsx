import {CourseStandardCard} from "@/app/components/course-standard";
import {TrustworthyLessonCard} from "@/app/components/trustworthy-lesson-card";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import packs from "@/content/code-packs.json";
import { findProgram } from "@/lib/academy";

type Pack = {
  title: string;
  summary: string;
  zip: string;
  dir: string;
  cpu: { cmd: string; note: string; cwd?: string }[];
  files: { name: string; bytes: number }[];
  scripts: { name: string; lang: string; desc: string; cpu: boolean }[];
  labs: string[] | null;
  rag: string[] | null;
  links: { label: string; url: string }[];
  totalFiles: number;
};

const ALL = packs.packs as Record<string, Pack>;

// 静态导出要求动态路由声明全部合法 slug：代码包清单里的每个 slug。
export function generateStaticParams() {
  return Object.keys(ALL).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = ALL[slug];
  if (!p) return { title: "代码包未找到" };
  return { title: `${p.title} · 代码包`, description: p.summary };
}

function LangBadge({ lang }: { lang: string }) {
  const map: Record<string, string> = { python: "py", py: "py", bash: "sh", yaml: "yml", promql: "promql", nginx: "conf" };
  return (
    <code
      style={{
        font: "10px Consolas,monospace",
        color: "var(--accent-bright)",
        border: "1px solid var(--border)",
        borderRadius: 4,
        padding: "1px 5px",
        whiteSpace: "nowrap",
      }}
    >
      {map[lang] || lang}
    </code>
  );
}

export default function CodePackPage({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense
      fallback={
        <div className="container" style={{ padding: 64, color: "var(--text-dim)" }}>
          加载中…
        </div>
      }
    >
      <CodePackBody params={params} />
    </Suspense>
  );
}

async function CodePackBody({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const pack = ALL[slug];
  if (!pack) notFound();
  const program = findProgram(slug);
  const courseHref = `/courses/${slug}`;
  const monospace: React.CSSProperties = { font: "13px/1.8 Consolas,monospace", background: "#0d161d", border: "1px solid var(--border)", borderRadius: 7, padding: "14px 16px", overflowX: "auto", color: "var(--text)" };

  return (
    <>
    {slug==="p1-inference-specialty"&&<div className="container" style={{paddingTop:24}}><TrustworthyLessonCard/></div>}
      <section className="ac-page-hero">
        <div className="container">
          <div className="ac-breadcrumb" style={{ fontSize: 12, color: "var(--text-dim)", marginBottom: 14 }}>
            <Link href="/courses" className="ac-text-link" style={{ marginRight: 6 }}>课程与路径</Link>
            <span style={{ margin: "0 6px" }}>/</span>
            <Link href={courseHref} className="ac-text-link" style={{ marginRight: 6 }}>{program?.title ?? pack.title}</Link>
            <span style={{ margin: "0 6px" }}>/</span>
            <span>代码包</span>
          </div>
          <p className="ac-eyebrow">CODE PACK · DOWNLOAD & RUN</p>
          <h1>{pack.title} · 代码包</h1>
          <p className="ac-muted" style={{ maxWidth: 720 }}>{pack.summary}</p>
          <div className="ac-detail-facts" style={{ display: "flex", gap: 30, marginTop: 22 }}>
            <div><span style={{ display: "block", fontSize: 10, color: "var(--text-dim)" }}>包内文件</span>{pack.totalFiles} 个</div>
            <div><span style={{ display: "block", fontSize: 10, color: "var(--text-dim)" }}>一键运行</span>python run_all.py</div>
            <div><span style={{ display: "block", fontSize: 10, color: "var(--text-dim)" }}>环境要求</span>Python 3.11+（标准库为主）</div>
          </div>
        </div>
      </section>
      <div className="container"><CourseStandardCard sku={slug}/></div>

      <div className="container ac-document" style={{ maxWidth: 980 }}>
        <section>
          <p className="ac-eyebrow">GET THE PACK</p>
          <h2>下载并一键运行</h2>
          <p>下载 zip 后解压，进入包含 run_all.py 的目录，执行 <code>python run_all.py</code>；Windows 可在 PowerShell 执行 <code>./run.ps1</code>，macOS / Linux 可执行 <code>sh run.sh</code>。使用虚拟环境时，子脚本沿用当前 Python。CPU 示例会自动运行；缺少依赖或需要 GPU、运行中服务的部分会明确提示，不会自动启动长驻服务。</p>
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginTop: 20 }}>
            <a href={pack.zip} download className="btn btn-primary" style={{ textDecoration: "none" }}>
              ⬇ 下载 {slug}-code-pack.zip
            </a>
            <a href="#files" className="btn btn-ghost" style={{ textDecoration: "none" }}>浏览包内文件</a>
            <Link href={courseHref} className="btn btn-ghost" style={{ textDecoration: "none" }}>返回课程介绍</Link>
          </div>
          <pre style={monospace}>python run_all.py</pre>
        </section>

        {pack.cpu.length > 0 && (
          <section>
            <p className="ac-eyebrow">ONE-CLICK RUN</p>
            <h2>run_all.py 会自动运行</h2>
            <div className="ac-table-wrap">
              <table className="ac-comparison">
                <thead><tr><th style={{ width: "40%" }}>命令</th><th>工作目录</th><th>说明</th></tr></thead>
                <tbody>
                  {pack.cpu.map((c) => (
                    <tr key={c.cmd}><td><code>{c.cmd}</code></td><td><code>{c.cwd === "." || !c.cwd ? "解压后的包目录" : `${c.cwd}/`}</code></td><td>{c.note}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <section id="files">
          <p className="ac-eyebrow">COMPLETE FILE INVENTORY</p>
          <h2>包内文件，逐个查看或下载</h2>
          <p>下面列出 ZIP 内的全部 {pack.totalFiles} 个文件，包括说明、启动器、数据样例与代码；不依赖浏览器打开静态目录。</p>
          <div className="ac-table-wrap"><table className="ac-comparison"><thead><tr><th>文件</th><th>大小</th><th>操作</th></tr></thead><tbody>
            {pack.files.map(file => <tr key={file.name}><td><code>{file.name}</code></td><td>{file.bytes.toLocaleString()} B</td><td><a href={`${pack.dir}${file.name}`} target="_blank" rel="noreferrer">查看 ↗</a>{" · "}<a href={`${pack.dir}${file.name}`} download>下载 ↓</a></td></tr>)}
          </tbody></table></div>
        </section>

        {pack.scripts.length > 0 && (
          <section>
            <p className="ac-eyebrow">SCRIPT INVENTORY</p>
            <h2>讲义代码 · 全部可下载</h2>
            <p>以下脚本直接从本课讲义第 5.3 节抽取，文件名与讲义一致；带「自动运行」标记的已纳入 run_all.py。</p>
            <div className="ac-table-wrap">
              <table className="ac-comparison">
                <thead><tr><th>文件</th><th>语言</th><th>说明</th><th>状态</th></tr></thead>
                <tbody>
                  {pack.scripts.map((s) => (
                    <tr key={s.name}>
                      <td><a href={`${pack.dir}${s.name}`} download style={{ color: "var(--accent-bright)", textDecoration: "none" }}>{s.name}</a></td>
                      <td><LangBadge lang={s.lang} /></td>
                      <td>{s.desc || "—"}</td>
                      <td>{s.cpu ? <span style={{ color: "var(--accent-bright)" }}>自动运行</span> : <span style={{ color: "var(--text-dim)" }}>需环境</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {pack.labs && pack.labs.length > 0 && (
          <section>
            <p className="ac-eyebrow">STARTER LABS</p>
            <h2>通用起步实验 labs/</h2>
            <p>六个 CPU 实验：检索评测（Hit@k / MRR / 拒答混淆矩阵）、显存预算、成本核算、RL 数据流模拟、带引用问答服务与全量单测。全部仅用 Python 标准库。</p>
            <ul style={{ color: "var(--text-dim)", fontSize: 14, lineHeight: 2, columns: 2 }}>
              {pack.labs.map((f) => (
                <li key={f}><a href={`${pack.dir}labs/${f}`} download style={{ color: "var(--accent-bright)", textDecoration: "none" }}>{f}</a></li>
              ))}
            </ul>
          </section>
        )}

        {pack.rag && pack.rag.length > 0 && (
          <section>
            <p className="ac-eyebrow">RAG MATERIALS</p>
            <h2>RAG 配套代码 rag/</h2>
            <p>在解压后的包目录先执行 <code>python -m pip install -r rag/requirements-basic.txt</code>，再运行 <code>python run_all.py</code>。单独运行 01 / 05 时先进入 rag/ 目录；02~04 需要本地 Embedding 模型或第三方 API。</p>
            <ul style={{ color: "var(--text-dim)", fontSize: 14, lineHeight: 2, columns: 2 }}>
              {pack.rag.map((f) => (
                <li key={f}><a href={`${pack.dir}rag/${f}`} download style={{ color: "var(--accent-bright)", textDecoration: "none" }}>{f}</a></li>
              ))}
            </ul>
          </section>
        )}

        {pack.links.length > 0 && (
          <section>
            <p className="ac-eyebrow">REFERENCES</p>
            <h2>参考资料（点击可跳转）</h2>
            <ul style={{ color: "var(--text-dim)", fontSize: 14, lineHeight: 2.2, paddingLeft: 20 }}>
              {pack.links.map((l) => (
                <li key={l.url}><a href={l.url} target="_blank" rel="noopener noreferrer" style={{ color: "var(--accent-bright)", textDecoration: "none" }}>{l.label} ↗</a> <span style={{ fontSize: 11 }}>{l.url}</span></li>
              ))}
            </ul>
          </section>
        )}

        <section>
          <p className="ac-eyebrow">HOW IT FITS</p>
          <h2>代码包与课程的关系</h2>
          <p>代码包是课程的「动手入口」，不是全部。完整讲义包含原理深挖、对照实验、排障清单与验收标准，代码只有放进课程的学习顺序里才能变成作品。</p>
          <p style={{ color: "var(--text-dim)", fontSize: 12 }}>合规说明：脚本用于教学复现与工程练习，不构成性能保证；GPU 实验结果需在锁定的驱动、框架、模型与硬件环境中验证。不要提交真实账号、密钥或客户敏感数据。</p>
        </section>
      </div>
    </>
  );
}
