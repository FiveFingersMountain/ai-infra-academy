import type { ReactNode } from "react";
import { MermaidDiagram } from "@/app/components/mermaid-diagram";
import {CourseQuiz,type CourseQuestion} from "@/app/components/course-quiz";
import {LessonFigure} from "@/app/components/lesson-figure";
import {LabPlayground} from "@/app/components/lab-playground";
import {AscendLabWorkbench} from "@/app/components/ascend-lab-workbench";
import {CourseStandardHeader,CourseDiagnostics} from "@/app/components/course-standard";
import {ChapterDelivery} from "@/app/components/chapter-delivery";

function safeHref(value: string): string | undefined {
  return /^(https?:\/\/|\/(?!\/)|#)/i.test(value.trim()) ? value.trim() : undefined;
}

/**
 * Minimal markdown renderer for lesson bodies (headings, lists, tables,
 * fenced code, blockquotes, inline bold/code/links). Not a general-purpose
 * parser — course markdown is well-formed and authored in-house.
 * All output is React elements, never dangerouslySetInnerHTML, so course
 * content cannot inject scripts.
 */

function inline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  // order matters: code first so bold markers inside code stay literal
  const re = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\[[^\]]+\]\([^)]+\))|(https?:\/\/[^\s)<>]+)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) nodes.push(text.slice(last, m.index));
    const tok = m[0];
    const key = `${keyPrefix}-i${i++}`;
    if (tok.startsWith("`")) {
      nodes.push(<code key={key}>{tok.slice(1, -1)}</code>);
    } else if (tok.startsWith("**")) {
      nodes.push(<strong key={key}>{tok.slice(2, -2)}</strong>);
    } else if (tok.startsWith("[")) {
      const mm = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(tok)!;
      nodes.push(
        <a key={key} href={safeHref(mm[2])} target={/^https?:/.test(mm[2]) ? "_blank" : undefined} rel="noreferrer">{mm[1]}</a>
      );
    } else {
      nodes.push(
        <a key={key} href={tok} target="_blank" rel="noreferrer">{tok}</a>
      );
    }
    last = m.index + tok.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

export function Markdown({ source,idPrefix="" }: { source: string;idPrefix?:string }) {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let key = 0;
  let headingIndex=0;

  while (i < lines.length) {
    const line = lines[i];

    // Authoring boundaries are comments, not learner-visible prose.
    if (line.trimStart().startsWith("<!--")) {
      while (i < lines.length && !lines[i].includes("-->")) i += 1;
      i += 1;
      continue;
    }

    // fenced code
    if (line.trimStart().startsWith("```")) {
      const language = line.trim().slice(3).trim();
      const buf: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trimStart().startsWith("```")) {
        buf.push(lines[i]);
        i += 1;
      }
      i += 1; // closing fence
      if(language==="chapter-delivery"){
        try{const data=JSON.parse(buf.join("\n"));if(typeof data.uid==="string"){blocks.push(<ChapterDelivery key={`chapter-${data.uid}-${key++}`} uid={data.uid}/>);continue;}}catch{}
      }
      if(language==="lesson-figure"){
        try{const data=JSON.parse(buf.join("\n"));if(typeof data.chapter==="string"){blocks.push(<LessonFigure key={`k${key++}`} chapter={data.chapter}/>);continue;}}catch{}
      }
      if(language==="lab-playground"){
        try{const data=JSON.parse(buf.join("\n"));if(data.mode==="stream"||data.mode==="decision"){blocks.push(<LabPlayground key={`k${key++}`} mode={data.mode}/>);continue;}}catch{}
      }
      if(language==="ascend-lab"){
        try{const data=JSON.parse(buf.join("\n"));if(data.mode==="environment"||data.mode==="diagnostic"){blocks.push(<AscendLabWorkbench key={`k${key++}`} mode={data.mode}/>);continue;}}catch{}
      }
      if(language==="course-standard"||language==="course-diagnostic"){
        try{const data=JSON.parse(buf.join("\n"));if(typeof data.sku==="string"){
          blocks.push(language==="course-standard"?<CourseStandardHeader key={`standard-${data.sku}-${key++}`} sku={data.sku} task={data.task}/>:<CourseDiagnostics key={`diagnostic-${data.sku}-${key++}`} sku={data.sku}/>);continue;
        }}catch{}
      }
      if(language==="answer"){
        const answerKey=`answer-${key++}`;blocks.push(<details className="tl-answer" key={answerKey}><summary>先完成练习，再展开参考解析</summary><Markdown source={buf.join("\n")} idPrefix={`${idPrefix}${answerKey}-`}/></details>);continue;
      }
      if (language === "mermaid") {
        blocks.push(<MermaidDiagram key={`k${key++}`} source={buf.join("\n")} />);
        continue;
      }
      if(language==="course-quiz"){
        try{const questions=JSON.parse(buf.join("\n")) as CourseQuestion[];
          if(Array.isArray(questions)&&questions.length>0&&questions.every(q=>typeof q.prompt==="string"&&Array.isArray(q.options)&&Array.isArray(q.answers))){blocks.push(<CourseQuiz key={buf.join("\n")} questions={questions}/>);continue;}
        }catch{/* A malformed authored exercise is shown as text, never executed. */}
      }
      blocks.push(
        <pre className="md-code" key={`k${key++}`}>
          <code>{buf.join("\n")}</code>
        </pre>
      );
      continue;
    }

    // heading
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (h) {
      const level = h[1].length;
      const content = inline(h[2], `h${key}`);
      const Tag = (["h1", "h2", "h3", "h4"] as const)[level - 1];
      blocks.push(<Tag key={`k${key++}`} id={`${idPrefix}section-${headingIndex++}`} className={`md-h md-h${level}`}>{content}</Tag>);
      i += 1;
      continue;
    }

    // table
    if (line.includes("|") && i + 1 < lines.length && /^\s*\|?[\s:|-]+\|[\s:|-]*$/.test(lines[i + 1])) {
      const parseRow = (row: string) =>
        row.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
      const header = parseRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes("|") && lines[i].trim() !== "") {
        rows.push(parseRow(lines[i]));
        i += 1;
      }
      blocks.push(
        <div className="md-table-scroll" key={`k${key++}`}><table className="md-table">
          <thead>
            <tr>{header.map((c, ci) => <th key={ci}>{inline(c, `th${key}-${ci}`)}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r, ri) => (
              <tr key={ri}>
                {r.map((c, ci) => <td key={ci}>{inline(c, `td${key}-${ri}-${ci}`)}</td>)}
              </tr>
            ))}
          </tbody>
        </table></div>
      );
      continue;
    }

    // blockquote (may span consecutive > lines)
    if (line.trimStart().startsWith(">")) {
      const buf: string[] = [];
      while (i < lines.length && lines[i].trimStart().startsWith(">")) {
        buf.push(lines[i].replace(/^\s*>\s?/, ""));
        i += 1;
      }
      blocks.push(
        <blockquote key={`k${key++}`}>
          {buf.map((b, bi) => <p key={bi}>{inline(b, `bq${key}-${bi}`)}</p>)}
        </blockquote>
      );
      continue;
    }

    // ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ""));
        i += 1;
      }
      blocks.push(
        <ol key={`k${key++}`}>
          {items.map((it, ii) => <li key={ii}>{inline(it, `ol${key}-${ii}`)}</li>)}
        </ol>
      );
      continue;
    }

    // unordered list
    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*]\s+/, ""));
        i += 1;
      }
      blocks.push(
        <ul key={`k${key++}`}>
          {items.map((it, ii) => <li key={ii}>{inline(it, `ul${key}-${ii}`)}</li>)}
        </ul>
      );
      continue;
    }

    // horizontal rule
    if (/^\s*---+\s*$/.test(line)) {
      blocks.push(<hr key={`k${key++}`} />);
      i += 1;
      continue;
    }

    // blank
    if (line.trim() === "") {
      i += 1;
      continue;
    }

    // paragraph (consume until blank line or a block start)
    const buf: string[] = [line];
    i += 1;
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !lines[i].trimStart().startsWith("<!--") &&
      !lines[i].trimStart().startsWith("```") &&
      !/^(#{1,4})\s+/.test(lines[i]) &&
      !lines[i].trimStart().startsWith(">") &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !/^\s*[-*]\s+/.test(lines[i]) &&
      !(lines[i].includes("|") && lines[i].trim() !== "")
    ) {
      buf.push(lines[i]);
      i += 1;
    }
    blocks.push(<p key={`k${key++}`}>{inline(buf.join(" "), `p${key}`)}</p>);
  }

  let fenced=false,index=0;
  const outline:{id:string;title:string}[]=[];
  for(const line of lines){if(line.trimStart().startsWith("```")){fenced=!fenced;continue;}if(fenced)continue;const match=/^(#{1,4})\s+(.*)$/.exec(line);if(match){if(match[1].length===2||match[1].length===3)outline.push({id:`${idPrefix}section-${index}`,title:match[2].replace(/\*\*|`/g,"")});index++;}}
  return <div className="md-body">{outline.length>3&&<details className="cm-lesson-outline"><summary>本节路线 · {outline.length} 个小节 · 点击定位</summary><ol>{outline.map(h=><li key={h.id}><a href={`#${h.id}`}>{h.title}</a></li>)}</ol></details>}{blocks}</div>;
}
