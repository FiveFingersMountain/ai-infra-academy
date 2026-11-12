// render-md.mjs —— 把单个 markdown 渲染成独立 HTML（无依赖，够用即可）
// 用法：node render-md.mjs <input.md> <output.html>
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import {resolve,dirname,basename,relative} from "node:path";
import {fileURLToPath} from "node:url";

const [, , input, requestedOutput] = process.argv;
if(!input)throw new Error("Usage: node render-md.mjs <input.md> [private-preview.html]");
const academyRoot=resolve(dirname(fileURLToPath(import.meta.url)),"../..");
const output=requestedOutput??resolve(academyRoot,"_internal/authoring-previews",basename(input,".md")+".html");
const publicRoot=resolve(academyRoot,"web/public");
const publicRelative=relative(publicRoot,resolve(output));
if(!publicRelative.startsWith("..")&&!resolve(output).startsWith(resolve(academyRoot,"_internal")))throw new Error("Authoring previews belong in _internal/authoring-previews. Publish reviewed free lessons through sync_coursepack.py.");
mkdirSync(dirname(resolve(output)),{recursive:true});
const src = readFileSync(input, "utf8");

const esc = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const inline = (s) =>
  s
    .replace(/`([^`]+)`/g, (_, c) => `<code>${esc(c)}</code>`)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>");

// parse table rows
function parseTable(lines) {
  const head = lines[0].split("|").slice(1, -1).map((c) => c.trim());
  const rows = [];
  for (const l of lines.slice(2)) {
    if (!l.trim()) continue;
    const cells = l.split("|").slice(1, -1).map((c) => inline(c.trim()));
    rows.push(cells);
  }
  return { head, rows };
}

const out = [];
const lines = src.split(/\r?\n/);
let i = 0;
let inCode = false;
let codeLang = "";
let codeBuf = [];
let inBlockquote = false;
let blockquoteBuf = [];
let inHtml = false;
let htmlTag = "";
let htmlBuf = [];
let htmlDepth = 0;

const flushBlockquote = () => {
  if (blockquoteBuf.length) {
    out.push(`<blockquote>${blockquoteBuf.map((l) => `<p>${inline(l)}</p>`).join("")}</blockquote>`);
    blockquoteBuf = [];
    inBlockquote = false;
  }
};

while (i < lines.length) {
  const line = lines[i];

  if (line.trim().startsWith("```")) {
    if (!inCode) {
      flushBlockquote();
      inCode = true;
      codeLang = line.trim().slice(3);
      codeBuf = [];
    } else {
      out.push(`<pre><code class="lang-${codeLang}">${esc(codeBuf.join("\n"))}</code></pre>`);
      inCode = false;
      codeBuf = [];
    }
    i++;
    continue;
  }
  if (inCode) {
    codeBuf.push(line);
    i++;
    continue;
  }
  // 原样透传 HTML 块（<details> / <div> / <script> / <style> 等），不做转义，支持嵌套计数
  const htmlOpen = line.trim().match(/^<([a-zA-Z][a-zA-Z0-9-]*)/);
  if (!inCode && (htmlOpen || inHtml)) {
    if (!inHtml && htmlOpen && !line.trim().startsWith("```")) {
      flushBlockquote();
      inHtml = true;
      htmlTag = htmlOpen[1];
      htmlBuf = [line];
      htmlDepth = 0;
    } else if (inHtml) {
      htmlBuf.push(line);
    }
    // 统计本行开/闭标签，更新嵌套深度
    if (inHtml) {
      const re = new RegExp(`<${htmlTag}(\\s|>)|</${htmlTag}>`, "g");
      let mm;
      while ((mm = re.exec(line)) !== null) {
        if (mm[1]) htmlDepth += 1;
        else htmlDepth -= 1;
      }
      if (htmlDepth <= 0) {
        out.push(htmlBuf.join("\n"));
        htmlBuf = [];
        inHtml = false;
        htmlTag = "";
        htmlDepth = 0;
      }
    }
    i++;
    continue;
  }
  if (line.trim() === "") {
    flushBlockquote();
    i++;
    continue;
  }
  if (line.startsWith("> ")) {
    inBlockquote = true;
    blockquoteBuf.push(line.slice(2));
    i++;
    continue;
  }
  flushBlockquote();

  const h = line.match(/^(#{1,6})\s+(.*)$/);
  if (h) {
    const lvl = h[1].length;
    out.push(`<h${lvl}>${inline(h[2])}</h${lvl}>`);
    i++;
    continue;
  }
  if (line.startsWith("|") && lines[i + 1] && /^\|?[\s:|-]+\|[\s:|-]+\|/.test(lines[i + 1])) {
    const t = [];
    while (i < lines.length && lines[i].startsWith("|")) {
      t.push(lines[i]);
      i++;
    }
    const { head, rows } = parseTable(t);
    out.push(
      `<div class="tbl"><table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join("")}</tr></thead><tbody>${rows
        .map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`)
        .join("")}</tbody></table></div>`
    );
    continue;
  }
  const ul = line.match(/^[-*]\s+(.*)$/);
  if (ul) {
    const items = [];
    while (i < lines.length && (lines[i].match(/^[-*]\s+(.*)$/))) {
      items.push(inline(lines[i].slice(2).trim()));
      i++;
    }
    out.push(`<ul>${items.map((it) => `<li>${it}</li>`).join("")}</ul>`);
    continue;
  }
  const ol = line.match(/^\d+\.\s+(.*)$/);
  if (ol) {
    const items = [];
    while (i < lines.length && lines[i].match(/^\d+\.\s+(.*)$/)) {
      items.push(inline(lines[i].replace(/^\d+\.\s+/, "")));
      i++;
    }
    out.push(`<ol>${items.map((it) => `<li>${it}</li>`).join("")}</ol>`);
    continue;
  }
  out.push(`<p>${inline(line)}</p>`);
  i++;
}
flushBlockquote();

const firstH1 = src.match(/^#\s+(.+)$/m);
const pageTitle = firstH1 ? firstH1[1].trim() : "预览";

const html = `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${pageTitle}</title>
<style>
body{font-family:-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;line-height:1.75;color:#1a1a1a;max-width:820px;margin:0 auto;padding:40px 24px 80px;background:#fff}
h1{font-size:1.9em;border-bottom:2px solid #2563eb;padding-bottom:8px;margin-top:8px}
h2{font-size:1.35em;margin-top:36px;color:#111}
h3{font-size:1.1em;margin-top:28px;color:#2563eb}
blockquote{background:#f3f6ff;border-left:4px solid #2563eb;margin:16px 0;padding:10px 16px;border-radius:4px;color:#333}
pre{background:#0f172a;color:#e2e8f0;padding:14px 16px;border-radius:8px;overflow-x:auto;font-size:.92em}
code{font-family:Consolas,Menlo,monospace}
p code{background:#eef2f7;padding:1px 5px;border-radius:4px;color:#c2410c}
table{border-collapse:collapse;width:100%;margin:14px 0;font-size:.95em}
th{background:#2563eb;color:#fff;text-align:left;padding:8px 10px}
td{border:1px solid #dbe1ea;padding:8px 10px;vertical-align:top}
tr:nth-child(even) td{background:#f8fafc}
strong{color:#b91c1c}
ul,ol{padding-left:24px}
li{margin:4px 0}
details{margin:12px 0 20px;border:1px solid #dbe1ea;border-radius:8px;background:#f8fafc;padding:0 16px}
details summary{cursor:pointer;padding:12px 0;font-weight:600;color:#2563eb;outline:none}
details[open] summary{border-bottom:1px solid #e2e8f0;margin-bottom:10px}
details p{margin:8px 0;font-size:.96em}
details strong{color:#b91c1c}
.quiz{background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:4px 18px 14px;margin:16px 0}
.opts{list-style:none;margin:10px 0;padding:0}
.opts li{display:inline-block;margin:0 6px 6px 0}
.opts button{display:inline-block;margin:4px 6px 4px 0;padding:8px 14px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;cursor:pointer;font-size:.95em;font-family:inherit;text-align:left}
.opts button:hover{background:#eff6ff;border-color:#2563eb}
.opts button.right{background:#dcfce7;border-color:#16a34a;color:#14532d;font-weight:600}
.opts button.wrong{background:#fee2e2;border-color:#dc2626;color:#7f1d1d}
.opts button:disabled{cursor:default;opacity:.85}
.fb{margin:6px 0 10px;padding:8px 12px;border-radius:8px;background:#f8fafc;font-size:.95em;min-height:1.2em}
.fb.ok{background:#f0fdf4;border-left:3px solid #16a34a}
.fb.no{background:#fef2f2;border-left:3px solid #dc2626}
</style></head><body>
${out.join("\n")}
</body></html>`;

writeFileSync(output, html, "utf8");
console.log(`written: ${output} (${html.length} bytes)`);
