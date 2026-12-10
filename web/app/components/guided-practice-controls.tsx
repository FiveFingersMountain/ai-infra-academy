"use client";

import { useState } from "react";
import type { GuidedPractice } from "@/lib/learning-paths";

export function PracticePrompt({ text }: { text: string }) {
  const [notice, setNotice] = useState("");

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(text);
      setNotice("提示词已复制");
    } catch {
      setNotice("可以选中下方文本手动复制");
    }
  }

  return (
    <details className="paths-disclosure">
      <summary>打开参考提示词</summary>
      <pre>{text}</pre>
      <button type="button" className="btn btn-ghost" onClick={copyPrompt}>复制提示词</button>
      <span className="paths-feedback" role="status">{notice}</span>
    </details>
  );
}

export function PracticeCheck({ check }: { check: GuidedPractice["check"] }) {
  const [selected, setSelected] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);

  return (
    <form className="paths-check" onSubmit={(event) => { event.preventDefault(); setSubmitted(true); }}>
      <fieldset>
        <legend>{check.question}</legend>
        {check.options.map((option, index) => (
          <label key={option}>
            <input type="radio" name="practice-answer" checked={selected === index} onChange={() => { setSelected(index); setSubmitted(false); }} />
            {option}
          </label>
        ))}
      </fieldset>
      <button type="submit" className="btn btn-primary" disabled={selected === null}>检查答案</button>
      {submitted && <p className="paths-feedback" role="status"><strong>{selected === check.answer ? "回答正确。" : "再核对原始材料。"}</strong> {check.explanation}</p>}
    </form>
  );
}
