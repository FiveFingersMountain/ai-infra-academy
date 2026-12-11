import Link from "next/link";

const strengths = [
  { number: "01", title: "华为退休专家，带你做对", text: "把一线工程经验拆成清楚的方法、关键判断和验收标准，边讲边带你完成任务。", proof: "专家讲方法，也带你交成果" },
  { number: "02", title: "战中学，当场做出成果", text: "围绕真实工作任务边学边练，从需求拆解、AI 协作到结果核验，完成一次完整交付。", proof: "不是看懂演示，而是亲手做完" },
  { number: "03", title: "按工作流程，练完整闭环", text: "从资料输入、任务执行、质量检查到交接复用，练的是能接进日常工作的完整方法。", proof: "从第一步到可验收交付" },
  { number: "04", title: "代码模板带回去，接着用", text: "带走可编辑的代码、模板、SOP 和检查清单，结合自己的岗位改造复用。", proof: "学完有成果，回去能上手" },
  { number: "05", title: "不只学工具，更会用 AI 做事", text: "学会拆任务、给上下文、设边界、验结果；换工具、换场景，也知道从哪里开始。", proof: "从会操作，走向会判断、会交付" },
];

export function TeachingEdge() {
  return (
    <section className="container teaching-edge" id="teaching-edge" aria-labelledby="teaching-edge-title">
      <div className="teaching-edge-heading">
        <p className="professional-poster-eyebrow">HoBel AI Academy · 教学体系</p>
        <h2 id="teaching-edge-title">不只教你会用 AI，<br />带你把工作真正做成。</h2>
        <p>专家带练、真实任务、完整交付，把 AI 技能练成回到岗位还能复用的工作方法。</p>
      </div>
      <div className="teaching-edge-grid">
        {strengths.map((item) => (
          <article className="teaching-edge-card" key={item.number}>
            <span className="teaching-edge-number">{item.number}</span>
            <h3>{item.title}</h3><p>{item.text}</p><strong>{item.proof}</strong>
          </article>
        ))}
      </div>
      <div className="teaching-edge-footer">
        <span>真实任务</span><b>→</b><span>专家带练</span><b>→</b><span>质量核验</span><b>→</b><span>成果带走</span><b>→</b><span>岗位复用</span>
        <Link href="/courses#beginner" className="paths-link">按目标选课程 <span aria-hidden="true">→</span></Link>
      </div>
    </section>
  );
}
