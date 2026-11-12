import Image from "next/image";
import lesson from "@/content/p1-trustworthy.json";

export function LessonFigure({chapter}:{chapter:string}){
 const item=lesson.chapters.find(c=>c.id===chapter);if(!item)return null;
 const src=`/images/lessons/p1-trustworthy/${item.image}`;
 return <figure className="tl-figure"><div className="tl-figure-heading"><span>图 {item.id} / ARCHITECTURE & FLOW</span><a href={src} target="_blank" rel="noreferrer">打开原图放大 ↗</a></div><a href={src} target="_blank" rel="noreferrer" aria-label={`放大架构图：${item.figureTitle}`}><Image unoptimized src={src} width={1920} height={1080} sizes="(max-width: 850px) 95vw, 1100px" alt={item.figureTitle+"。"+item.flow.join(" → ")+"。"+item.support}/></a><figcaption><strong>{item.figureTitle}</strong><ol>{item.flow.map((node,i)=><li key={node}><b>{i+1}</b>{node}</li>)}</ol><p>{item.support}</p><small>技术架构教学图 · 按编号理解主流程；支撑与观测关系单独阅读。手机端可打开原图缩放。</small></figcaption></figure>;
}
