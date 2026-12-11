/**
 * 静态导出后修复脚本：GitHub Pages 子路径部署（/academy）时，
 * Next 会自动给 Link / next/image / _next 加 basePath 前缀，
 * 但数据源里手写的 public 绝对路径（"/images/、"/code/、"/labs/、"/downloads/）不会，
 * 这里统一补上 /academy 前缀，避免子路径下 404。
 *
 * 用法：node scripts/fix-static-paths.mjs [outDir]
 */
import { readdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { join } from "node:path";

const outDir = process.argv[2] || new URL("../out", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

if (!basePath) {
  console.log("NEXT_PUBLIC_BASE_PATH 为空，无需修复。");
  process.exit(0);
}

// 只修 public 资源目录，不碰站内路由。
const PUBLIC_DIRS = ["images", "code", "labs", "downloads", "fieldguide", "uploads", "workbuddy-camp"];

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

// 匹配 "…/images/… 且前面不是 /academy；同样处理单引号。
const re = new RegExp(`(?<!${basePath})"/(${PUBLIC_DIRS.join("|")})/`, "g");
const re2 = new RegExp(`(?<!${basePath})'/(${PUBLIC_DIRS.join("|")})/`, "g");

let total = 0;
for (const f of files) {
  const src = readFileSync(f, "utf8");
  let out = src.replace(re, `"${basePath}/$1/`).replace(re2, `'${basePath}/$1/`);
  const n = (src.match(re) || []).length + (src.match(re2) || []).length;
  if (n > 0) {
    writeFileSync(f, out);
    total += n;
  }
}
console.log(`fixed ${total} paths in ${files.length} files (basePath=${basePath})`);
