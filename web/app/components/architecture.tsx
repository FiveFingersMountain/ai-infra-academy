import Link from "next/link";
import {architectureLayers,resolveLesson,coursePosition} from "@/lib/architecture";
import {programs,previewHref,priceLabel,programUnits,type Program} from "@/lib/academy";
import {courseProduct,levelLabels} from "@/lib/course-product";
export function ArchitectureOverview(){
 return <ol className="ax-stack" aria-label="AI 系统六层架构">{architectureLayers.map((l,i)=><li key={l.id}><Link href={`/curriculum#${l.id}`}><span className="ax-number">0{i+1}</span><div><strong>{l.title}</strong><small>{l.technologies.join(" · ")}</small></div><span aria-hidden="true">↗</span></Link></li>)}</ol>;
}
const icons:Record<string,string>={p1:"↗",p2:"⇄",p3:"▦",p4:"⟳",rag:"⌕",u2:"⌘",u3:"◇",u4:"∿",fieldguide:"▤",g1:"⌁",g2:"＋",u1:"→",b1:"⊞"};
const FIELD_SKUS=new Set(["p1","p2","p4","rag","u3","b1","fieldguide"]),ASCEND_SKUS=new Set(["p3","p4","u4","fieldguide"]),GPU_SKUS=new Set(["p1","p2","p3","p4","u4","b1"]);
function courseBadges(sku:string){const out:{k:string;cls:string;label:string}[]=[];if(FIELD_SKUS.has(sku))out.push({k:"field",cls:"is-field",label:"来自一线项目"});if(ASCEND_SKUS.has(sku))out.push({k:"ascend",cls:"is-ascend",label:"昇腾适配"});if(GPU_SKUS.has(sku))out.push({k:"gpu",cls:"is-gpu",label:"云 GPU 实战"});if(!out.length)out.push({k:"cpu",cls:"",label:"CPU 沙箱免费"});return out;}
export function ArchitectureCourseCard({program:p,compareSelected,onCompareToggle}:{program:Program;compareSelected?:boolean;onCompareToggle?:()=>void}){
 const href=p.sku==="fieldguide"?"/fieldguide":`/courses/${p.slug}`,product=courseProduct(p),position=coursePosition(p);
 return <article className={`ax-course-card lp-course-${p.sku}`} data-course-sku={p.sku}>
   <div className="lp-course-top"><span className="lp-course-icon" aria-hidden="true">{icons[p.sku]}</span><Link href={position.href} className="lp-course-category">{position.label}</Link>{onCompareToggle&&<label className="lp-compare-choice"><input type="checkbox" checked={compareSelected} onChange={onCompareToggle}/><span>对比<span className="sr-only">{p.title}</span></span></label>}</div>
   <h3><Link href={href}>{p.title}<span aria-hidden="true">↗</span></Link></h3><p>{p.subtitle}</p>
   <div className="lp-course-badges">{courseBadges(p.sku).map(b=><span key={b.k} className={`lp-course-badge ${b.cls}`}>{b.label}</span>)}</div>
   <div className="lp-course-facts"><span>{levelLabels[product.level]}</span><span>{p.weeks}</span><span>{programUnits(p).length} 节图文</span></div>
   <div className="lp-course-result"><span>最终成果</span><p>{product.result}</p></div>
   <div className="ax-course-foot"><div><strong>{priceLabel(p)}</strong>{p.priceCents>0&&p.sku!=="b1"&&<small>参考价</small>}</div><div className="lp-card-actions"><Link href={href}>{p.sku==="b1"?"了解内训":"查看课程"} ↗</Link>{p.sku!=="b1"&&<Link href={previewHref(p)}>免费试读</Link>}</div></div>
 </article>;
}
export function ArchitectureLessons(){
 return <div className="ax-layer-list">{architectureLayers.map((l,i)=><section className="ax-layer" id={l.id} key={l.id}><header><span className="ax-number">0{i+1}</span><div><p className="ax-overline">{l.title}</p><h2>{l.heading}</h2><p>{l.description}</p></div></header><div className="ax-layer-body"><div><h3>从已有课件开始</h3><ol className="ax-lesson-list">{l.lessons.map(ref=>{const {program,unit,href}=resolveLesson(ref);return <li key={`${ref.sku}-${ref.uid}`}><Link href={href}><span>{unit.title}</span><small>{program.title} · {unit.minutes} 分钟阅读 · {unit.free?"免费试读":"课程内学习"} ↗</small></Link></li>;})}</ol><p className="ax-outcome"><span>学完能做</span>{l.outcome}</p></div><aside><h3>{l.courses.length?"深入学习":"相关课程中的专题"}</h3>{(l.courses.length?l.courses:["u2","rag"]).map(sku=>{const p=programs.find(p=>p.sku===sku)!;return <Link className="ax-related" key={sku} href={`/courses/${p.slug}`}><strong>{p.title} ↗</strong><small>{l.courses.length?`${programUnits(p).length} 节图文 · ${priceLabel(p)}`:"复用其中相关章节"}</small></Link>;})}{l.gap&&<p className="ax-coverage">{l.gap}</p>}<Link className="lp-layer-catalog" href={`/courses?track=professional&layer=${l.id}#course-directory`}>浏览本层全部课程 ↗</Link></aside></div></section>)}</div>;
}