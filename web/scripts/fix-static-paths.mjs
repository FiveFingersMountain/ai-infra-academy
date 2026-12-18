/**
 * 静态导出后修复脚本：GitHub Pages 子路径部署时，
 * Next 会自动给 Link / next/image / _next 加 basePath 前缀，
 * 但数据源里手写的 public 绝对路径（"/images/、"/code/ 等）不会，
 * 这里统一补上 basePath 前缀，避免子路径下 404。
 *
 * 用法：node scripts/fix-static-paths.mjs [outDir]
 *
 * 环境变量：
 *   NEXT_PUBLIC_BASE_PATH — 部署子路径前缀，如 "/ai-infra-academy"
 *                           未设置或为空时报错退出（不再静默跳过）。
 */
import { readdirSync, readFileSync, writeFileSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";

const outDir = process.argv[2] || new URL("../out", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const basePath = process.env.NEXT_PUBLIC_BASE_PATH;

// ── 前置检查 ──────────────────────────────────────────────
if (!outDir || !existsSync(outDir)) {
  console.error(`❌ fix-static-paths: out 目录不存在: ${outDir}`);
  console.error(`   请先运行 next build 生成静态导出。`);
  process.exit(1);
}

if (!basePath) {
  console.error(`❌ fix-static-paths: NEXT_PUBLIC_BASE_PATH 未设置或为空。`);
  console.error(`   子路径部署时必须设置此环境变量，否则图片/资源会 404。`);
  console.error(`   示例: NEXT_PUBLIC_BASE_PATH=/ai-infra-academy node scripts/fix-static-paths.mjs`);
  console.error(`   如果是根路径部署（无子路径），请显式设置为空字符串：NEXT_PUBLIC_BASE_PATH=""`);
  process.exit(1);
}

// ── 扫描 HTML 文件 ────────────────────────────────────────
const PUBLIC_DIRS = ["images", "code", "labs", "downloads", "fieldguide", "uploads", "workbuddy-camp", "code-starter-camp", "content-creator-camp", "data-decision-camp", "personal-brand-camp"];

const files = [];
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      walk(full);
    } else if (/\.(html|txt)$/.test(name)) {
      files.push(full);
    }
  }
}
walk(outDir);

if (files.length === 0) {
  console.error(`❌ fix-static-paths: out 目录中找不到任何 HTML/TXT 文件: ${outDir}`);
  process.exit(1);
}

// ── 修复路径 ──────────────────────────────────────────────
// 匹配 "…/images/… 且前面不是 basePath；同样处理单引号。
// Camp lesson URLs in React's serialized payloads still go through Next Link.
const re = new RegExp(`(?<!${basePath})"/(${PUBLIC_DIRS.join("|")})/(?!lessons/)`, "g");
const re2 = new RegExp(`(?<!${basePath})'/(${PUBLIC_DIRS.join("|")})/(?!lessons/)`, "g");

let total = 0;
let filesFixed = 0;
for (const f of files) {
  const src = readFileSync(f, "utf8");
  const n = (src.match(re) || []).length + (src.match(re2) || []).length;
  if (n > 0) {
    const out = src.replace(re, `"${basePath}/$1/`).replace(re2, `'${basePath}/$1/`);
    writeFileSync(f, out);
    total += n;
    filesFixed++;
  }
}

console.log(`✅ fix-static-paths: fixed ${total} paths in ${filesFixed}/${files.length} files (basePath=${basePath})`);
