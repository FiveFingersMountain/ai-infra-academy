"use client";

import { useState } from "react";
import Link from "next/link";
import { programs, previewHref } from "@/lib/academy";
import { architectureLayers } from "@/lib/architecture";
import { recommendProfessionalCourse, type StudyGoal } from "@/lib/course-product";

type Experience = "new" | "tool-user" | "developer" | "experienced";

export function StudyAdvisor() {
  const [goal, setGoal] = useState<StudyGoal>("applications");
  const [experience, setExperience] = useState<Experience>("new");
  const professional = experience === "developer" || experience === "experienced";
  const advice = professional ? recommendProfessionalCourse(goal, experience) : null;
  const course = advice ? programs.find((program) => program.sku === advice.sku) : undefined;

  return (
    <section className="container lp-advisor paths-advisor" id="find-your-course" aria-labelledby="advisor-title">
      <div><h2 id="advisor-title">从哪里开始？</h2><p>选一下你现在的基础，直接进入对应课程或项目。</p></div>
      <div className="lp-advisor-form">
        <div className="lp-advisor-fields">
          <label>我现在的基础
            <select value={experience} onChange={(event) => setExperience(event.target.value as Experience)}>
              <option value="new">第一次用 AI 做任务</option>
              <option value="tool-user">会用 AI 助手，想做完整项目</option>
              <option value="developer">会写代码，想补齐工程能力</option>
              <option value="experienced">做过 AI 工程，想深入专项</option>
            </select>
          </label>
          {professional && <label>我想掌握
            <select value={goal} onChange={(event) => setGoal(event.target.value as StudyGoal)}>
              {architectureLayers.map((layer) => <option key={layer.id} value={layer.id}>{layer.title} · {layer.heading}</option>)}
            </select>
          </label>}
        </div>
        <div className="lp-advice" aria-live="polite">
          {advice && course ? <>
            <span className="paths-track-name" data-track="professional">专业级</span><h3>{course.title}</h3>
            <p>{advice.reason}</p><small>{advice.prep}</small>
            <div className="lp-inline-actions"><Link className="paths-link" href={`/courses/${course.slug}`}>了解课程 →</Link><Link className="paths-link" href={previewHref(course)}>免费读一节 →</Link></div>
          </> : experience === "tool-user" ? <>
            <span className="paths-track-name" data-track="applied">应用级</span><h3>把会议纪要做成行动清单</h3>
            <p>用示例记录练习提取任务、明确责任人，再把工作流应用到下一场会议。</p>
            <Link href="/guided-practice/meeting-actions" className="paths-link">开始应用项目 →</Link>
          </> : <>
            <span className="paths-track-name" data-track="beginner">入门级</span><h3>WorkBuddy 办公入门</h3>
            <p>跟着例子完成第一个任务，学会给出材料、提出要求和核对结果。</p>
            <Link href="/workbuddy" className="paths-link">开始免费课 →</Link>
          </>}
        </div>
      </div>
    </section>
  );
}
