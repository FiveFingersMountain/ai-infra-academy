import Link from "next/link";
import "./guided-path.css";
const STEPS=[
 {no:"01",title:"先回想",body:"合上答案，先写判断与第一步猜想。答不上来，缺口才暴露。",tag:"闭卷提取"},
 {no:"02",title:"分步示范",body:"逐步看示范：先明确条件，再解释为什么，最后才给出步骤。",tag:"逐步解析"},
 {no:"03",title:"撤提示练习",body:"撤掉提示，做一道同源变式。只看过答案不算会。",tag:"同源变式"},
 {no:"04",title:"解释与迁移",body:"用自己的话解释一遍，再做迁移题，确认能用到新场景。",tag:"迁移复盘"},
];
const RULES=[
 {title:"看过解析或用过提示，不推进独立阶梯",body:"这类作答只记录巩固，不能证明独立掌握。"},
 {title:"当天复做只算巩固",body:"同一天重做同一题，不推进 1 / 3 / 7 / 14 天复习阶梯。"},
 {title:"跨日独立做对，才前进一轮",body:"隔天在无提示下做对，复习间隔才翻倍。"},
];
export function GuidedPath(){
 return <section className="gp-path" aria-labelledby="gp-title">
  <div className="gp-head"><div><p className="ax-overline">HOW EACH LESSON WORKS · 跟练四步</p><h2 id="gp-title">每一课，都按四步练到位。</h2><p>先写过程、再对答案；答错进错题队列，跨日独立回测才推进复习。</p></div><Link href="/courses#samples" className="ac-text-link">用真实样课体验一次 ↗</Link></div>
  <ol className="gp-steps">{STEPS.map(s=><li key={s.no}><span className="gp-no">{s.no}</span><i>{s.tag}</i><h3>{s.title}</h3><p>{s.body}</p></li>)}</ol>
  <div className="gp-rules"><b>判定规则</b><ul>{RULES.map(r=><li key={r.title}><strong>{r.title}</strong><span>{r.body}</span></li>)}</ul></div>
  <div className="gp-review"><div><p className="gp-overline">SPACED REVIEW · 间隔复习</p><h3>错题不是重看一遍，而是分天回测。</h3><p>复习按 1、3、7、14 天自动排队。第 4 轮独立做对后进入「已稳固」，仍可随时回来重测。</p></div><ol aria-label="复习阶梯"><li><b>1</b><span>第 1 轮<br/>次日回测</span></li><li><b>3</b><span>第 2 轮<br/>隔 3 天</span></li><li><b>7</b><span>第 3 轮<br/>隔 7 天</span></li><li><b>14</b><span>第 4 轮<br/>隔 14 天</span></li><li className="gp-done"><b>✓</b><span>已稳固</span></li></ol></div>
  <div className="gp-tools"><b>这套方法在网站里的入口</b><span><Link href="/#quick-diagnosis">首页 3 分钟自测 →</Link></span><span><Link href="/assessment">完整能力测评 →</Link></span><span><Link href="/workspaces">实战环境 · 分层训练 →</Link></span><span><Link href="/projects">作品验收标准 →</Link></span></div>
  <p className="gp-fine">完成某一课的跟练流程，只代表走完学习过程，不代表已经掌握；掌握以跨日独立回测与项目验收为准。学习记录保存在本机浏览器。</p>
 </section>;
}
