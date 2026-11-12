import Link from "next/link";
import {curriculumStages,domainCoverage,domainNames,domainNumbers,domainsFor,courseBySku,courseHref,stageFor,pathsFor,plannedCourses,type DomainId} from "@/lib/curriculum";
import type {Program} from "@/lib/academy";

export function CurriculumOrientation({compact=false}:{compact?:boolean}){
 return <section className={`cm-orientation container ${compact?"cm-compact":""}`} id="curriculum-overview"><div className="cm-section-heading"><div><p className="ac-eyebrow">THE WHOLE → YOUR PATH → THE WORK</p><h2>一张全局图，四条专业路径。</h2><p>学习顺序回答“先学什么”，技术领域回答“它在系统里负责什么”。先选起点，再选一个方向，最后用项目把能力连起来。</p></div><Link href={compact?"/curriculum":"#domain-map"} className="ac-text-link">{compact?"查看完整课程体系 ↗":"查看七域与课程对应 ↓"}</Link></div><ol className="cm-stage-flow">{curriculumStages.filter(s=>s.id!=="resources").map(s=><li key={s.id}><Link href={`/courses#stage-${s.id}`}><span>{s.number} / {s.title}</span><h3>{s.question}</h3><p>{s.description}</p><small>{s.id==="orientation"?"按需准备":s.id==="specialty"?"四个并行方向":"已有等价能力可衔接"} ↗</small></Link></li>)}</ol><div className="cm-map-legend"><span><i/>七个领域 = 技术在系统里的位置</span><span><i/>四个阶段 = 学习和交付的顺序</span><Link href="/fieldguide">¥99 图解手册 · 全程查阅工具 ↗</Link></div></section>;
}

export function DomainCourseBridge({domain,full=false}:{domain:DomainId;full?:boolean}){
 const coverage=domainCoverage[domain];
 return <div className={`cm-domain-bridge ${full?"cm-bridge-full":""}`} data-domain-bridge={domain}><div className="cm-bridge-title"><span>领域 {domainNumbers[domain]} · {domainNames[domain]}</span><Link href={`/curriculum#domain-${domain}`}>在全局体系中的位置 ↗</Link></div><p>{coverage.note}</p><div className="cm-bridge-links">{coverage.primary.map(sku=><Link key={sku} href={courseHref(sku)}><small>主修课程</small><strong>{courseBySku(sku).title} ↗</strong></Link>)}{coverage.support.slice(0,full?10:2).map(sku=><Link key={sku} href={courseHref(sku)}><small>{sku==="fieldguide"?"图解参考资料":"补充能力 / 专题"}</small><strong>{courseBySku(sku).title} ↗</strong></Link>)}{coverage.planned.map(slug=>{const p=plannedCourses.find(p=>p.slug===slug)!;return <Link className="cm-planned-link" key={slug} href={`/courses/${slug}`}><small>待上线 · 查看规划</small><strong>{p.title} ↗</strong></Link>;})}</div></div>;
}

export function CurriculumDomainMap(){
 return <section className="container ac-section" id="domain-map"><div className="cm-section-heading"><div><p className="ac-eyebrow">ONE ARCHITECTURE, SEVEN RESPONSIBILITIES</p><h2>3D 中的每个位置，<br/>都能找到学习入口。</h2><p>技术领域彼此协作，不是七门必须按顺序购买的课。主修课程、相关专题与待上线内容分别标明。</p></div><Link href="/?demo=1#system-experience" className="btn btn-ghost">回到 3D 看业务流 ↗</Link></div><div className="cm-domain-grid">{(Object.keys(domainNames) as DomainId[]).map(id=><article id={`domain-${id}`} key={id}><h3><span>{domainNumbers[id]}</span>{domainNames[id]}</h3><DomainCourseBridge domain={id} full/></article>)}</div></section>;
}

export function CoursePosition({program:p}:{program:Program}){
 const stage=stageFor(p.sku),paths=pathsFor(p.sku),domains=domainsFor(p.sku);
 return <section className="cm-course-position" aria-label="本课在课程体系中的位置"><div><p className="ac-eyebrow">YOUR POSITION IN THE CURRICULUM</p><h2>先知道这门课在全局中的位置。</h2></div><div className="cm-position-grid"><div><small>学习阶段</small><Link href={`/courses#stage-${stage.id}`}>{stage.number} · {stage.title} ↗</Link><p>{stage.description}</p></div><div><small>对应 3D 技术领域</small>{domains.map(id=><Link key={id} href={`/curriculum#domain-${id}`}>{domainNumbers[id]} · {domainNames[id]} ↗</Link>)}</div><div><small>建议衔接</small>{paths.length?paths.map(path=><Link href={`/curriculum#path-${path.id}`} key={path.id}>{path.name}完整路径 ↗</Link>):<Link href="/curriculum#paths">核对起点并选择路径 ↗</Link>}<p>前置能力可由已有项目证明；参考资料与咨询服务不构成必修。</p></div></div><Link className="ac-text-link" href="/?demo=1#system-experience">在 3D 业务流中理解技术职责 ↗</Link></section>;
}

export function PlannedCoursePanel({slug}:{slug:string}){
 const p=plannedCourses.find(p=>p.slug===slug)!;
 return <><section className="ac-page-hero"><div className="container"><div className="ac-breadcrumb"><Link href="/curriculum">完整课程体系</Link><span>/</span><span>{domainNames[p.domain]}</span></div><p className="ac-eyebrow">CURRICULUM ROADMAP / 待上线</p><h1>{p.title}</h1><p className="ac-muted">{p.why}</p><span className="cm-status">待上线 · 尚未开放报名</span></div></section><section className="container ac-section cm-planned-body"><div><h2>规划中的能力目标</h2><ul>{p.outcomes.map(o=><li key={o}>{o}</li>)}</ul><h2>拟定主题</h2><ol>{p.topics.map(t=><li key={t}>{t}</li>)}</ol><h3>建议先修</h3><p>{p.prerequisite}</p><p className="ac-muted">内容与上线时间尚未确定。本页用于说明体系中的能力缺口，暂不提供付费入口。</p><Link href={`/curriculum#domain-${p.domain}`} className="btn btn-ghost">回到所属技术领域 ↗</Link></div><aside><h2>现在可以先学什么？</h2><p>以下为相关资料或专题，不等同于本门独立课程。</p>{p.existing.map(sku=><Link key={sku} href={courseHref(sku)}>{courseBySku(sku).title} ↗</Link>)}<Link href="/curriculum#paths">查看完整学习路径 ↗</Link></aside></section></>;
}
