import Link from "next/link";
import "./lp-practice-band.css";
const POINTS=[
 {icon:"🖥",title:"CPU 沙箱，先跑通方法",body:"基础实验在浏览器沙箱里免费跑：命令、报错、复现与报告，不需要自备显卡。"},
 {icon:"☁",title:"云 GPU 实战，验证真实结论",body:"推理、多卡与平台类课程随课附赠教学 GPU 额度，按分钟计费、额度用尽自动暂停。"},
 {icon:"▦",title:"昇腾适配与验收",body:"目标设备、版本与配额确认后，再复现基线、对照测试并保留原始证据。"},
];
const TERM_LINES=[
 {t:"user@workspace",c:"~",o:"$",x:"git clone course-code && cd vllm-lab"},
 {t:"user@workspace",c:"~",o:"$",x:"make baseline           # CPU 先跑通方法"},
 {t:"user@workspace",c:"~",o:"$",x:"launch gpu -t a100      # 云 GPU 教学沙箱"},
 {t:"user@workspace",c:"~",o:"$",x:"watch -n2 nvidia-smi"},
 {t:"user@workspace",c:"~",o:"$",x:"pytest perf_regression",ok:"# 结果已保存，可复查"},
];
export function PracticeBand(){
 return <section className="lp-practice-band" aria-labelledby="pb-title">
  <div className="container">
   <p className="ax-overline">HANDS-ON BY DEFAULT · 结论在环境里验证</p>
   <h2 id="pb-title">每一个结论，<span>都在环境里验证。</span></h2>
   <div className="lp-practice-grid">
    <ul className="lp-practice-list">{POINTS.map(p=><li key={p.title}><i aria-hidden="true">{p.icon}</i><div><b>{p.title}</b><p>{p.body}</p></div></li>)}</ul>
    <div className="lp-term" aria-label="云上实战环境示例">
     <div className="lp-term-head"><i/><i/><i/><span>workspace-up · 云 GPU 教学沙箱</span></div>
     <div className="lp-term-body">{TERM_LINES.map((l,i)=><code key={i}><span className="ln">{i+1}</span><span className="c">{l.t}</span>:<span className="p">~</span> <span className="o">$</span> {l.x}{l.ok&&<span className="ok"> {l.ok}</span>}</code>)}</div>
    </div>
   </div>
   <p className="lp-term-note">阅读与方案推演不需要 GPU；CPU 基础环境免费。GPU / 昇腾额度、版本兼容与配额确认见各课程「实战环境」区块。<Link href="/workspaces">进入实战环境 ↗</Link></p>
  </div>
 </section>;
}
