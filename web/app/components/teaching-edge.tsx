import Image from "next/image";
import Link from "next/link";
import { BrandMark } from "./brand-mark";

const workflow = [
  { number: "01", title: "说清目标", text: "明确受众、用途和要解决的问题。" },
  { number: "02", title: "用 Imagen 生成", text: "写好提示词，探索不同视觉方向。" },
  { number: "03", title: "人工核验", text: "检查品牌、事实与实际使用场景。" },
  { number: "04", title: "带走成果", text: "整理成品、提示词和复用方法。" },
];

export function TeachingEdge() {
  return (
    <section className="container teaching-edge" id="teaching-edge" aria-labelledby="teaching-edge-title">
      <div className="teaching-edge-panel">
        <div className="teaching-edge-hero">
          <div className="teaching-edge-copy">
            <div className="teaching-edge-brand">
              <span className="teaching-edge-brand-mark"><BrandMark /></span>
              <span><strong>HoBel</strong><small>AI ACADEMY · 教学体系</small></span>
            </div>
            <p className="teaching-edge-kicker">从想法到可用成果</p>
            <h2 id="teaching-edge-title">学会用 Imagen，<br /><span>把想法做成作品。</span></h2>
            <p className="teaching-edge-intro">不止生成一张图。你会从需求和提示词开始，练习生成、判断、修改，再把成果整理成能带回岗位的方法。</p>
            <div className="teaching-edge-tags" aria-label="课程特点">
              <span>专家带练</span><span>真实任务</span><span>成果可复用</span>
            </div>
          </div>
          <figure className="teaching-edge-visual">
            <Image
              src="/images/teaching-edge/imagen-workflow.png"
              alt="用 Imagen 完成视觉工作的过程：从任务简报和提示词，到多方案生成、人工筛选与最终成品。"
              width={1536}
              height={1024}
              sizes="(max-width: 760px) 100vw, 56vw"
            />
            <figcaption><span>IMAGEN VISUAL LAB</span><b>生成只是开始，核验后才能交付。</b></figcaption>
          </figure>
        </div>

        <div className="teaching-edge-workflow" aria-label="Imagen 实战学习流程">
          {workflow.map((step, index) => (
            <div className="teaching-edge-step" key={step.number}>
              <span className="teaching-edge-step-number">{step.number}</span>
              <div><h3>{step.title}</h3><p>{step.text}</p></div>
              {index < workflow.length - 1 && <span className="teaching-edge-arrow" aria-hidden="true">→</span>}
            </div>
          ))}
        </div>

        <div className="teaching-edge-footer">
          <span>真实任务</span><b>→</b><span>Imagen 生成</span><b>→</b><span>质量核验</span><b>→</b><span>岗位复用</span>
          <Link href="/courses#beginner" className="paths-link">按目标选课程 <span aria-hidden="true">→</span></Link>
        </div>
      </div>
    </section>
  );
}
