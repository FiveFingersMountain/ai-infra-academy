/**
 * 构建后验证脚本：检查静态导出（out/ 目录）中的资源路径、图片完整性和页面结构。
 * 捕获 fix-static-paths 遗漏、Next.js 构建异常、或人为手写错误路径等问题。
 *
 * 用法：node scripts/verify-static-build.mjs [outDir]
 *
 * 环境变量：
 *   NEXT_PUBLIC_BASE_PATH — 部署子路径前缀，如 "/ai-infra-academy"
 *
 * 退出码：
 *   0 — 全部通过
 *   1 — 发现断链或缺失资源
 */
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, relative } from "node:path";

// ── 配置 ──────────────────────────────────────────────────
const outDir = process.argv[2] || new URL("../out", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
const PUBLIC_DIRS = ["images", "code", "labs", "downloads", "fieldguide", "uploads", "workbuddy-camp"];
const INTERMEDIATE_TRACKS = ["analytics", "automation", "ppt", "writing", "agents"];

// 必须存在的页面（相对于 outDir）
const REQUIRED_PAGES = [
  "index.html",
  "courses.html",
  "course-materials.html",
  "workbuddy.html",
  "workbuddy-camp.html",
  "about.html",
  "teams.html",
  "support.html",
  "guided-practice/meeting-actions.html",
  ...INTERMEDIATE_TRACKS.map((track) => `workbuddy-${track}.html`),
];

// 必须存在的图片资源（相对于 outDir 下的 public 目录）
const REQUIRED_IMAGES = [
  "images/intermediate-courses/overview.webp",
  "images/intermediate-courses/wb-analytics.webp",
  "images/intermediate-courses/wb-automation.webp",
  "images/intermediate-courses/wb-ppt.webp",
  "images/intermediate-courses/wb-writing.webp",
  "images/intermediate-courses/wb-agents.webp",
  "images/beginner-courses/overview.webp",
  "images/beginner-courses/workbuddy-basics.webp",
  "images/beginner-courses/content-creator.webp",
  "images/beginner-courses/data-decision.webp",
  "images/beginner-courses/code-starter.webp",
  "images/beginner-courses/personal-brand.webp",
];

// 期望的最少 HTML 文件数量（防止构建意外丢失页面）
const MIN_HTML_FILES = 200;

// ── 前置检查 ──────────────────────────────────────────────
if (!existsSync(outDir)) {
  console.error(`❌ verify: out 目录不存在: ${outDir}`);
  console.error(`   请先运行 next build 生成静态导出。`);
  process.exit(1);
}

let errors = 0;
let warnings = 0;
let filesChecked = 0;

function report(level, file, msg) {
  const prefix = level === "error" ? "❌" : "⚠️";
  const rel = relative(outDir, file) || file;
  console.log(`  ${prefix} ${rel}: ${msg}`);
  if (level === "error") errors++;
  else warnings++;
}

// ── 1. 检查必须页面 ──────────────────────────────────────
console.log("\n📋 检查必须存在的页面...");
for (const page of REQUIRED_PAGES) {
  const full = join(outDir, page);
  if (!existsSync(full)) {
    report("error", full, `页面缺失`);
  }
}

console.log("\n📥 检查中级课程工具包...");
for (const track of INTERMEDIATE_TRACKS) {
  const archive = `/downloads/wb-${track}-kit.zip`;
  const fullArchive = join(outDir, archive);
  const overview = join(outDir, `workbuddy-${track}.html`);
  if (!existsSync(fullArchive)) {
    report("error", fullArchive, "课程工具包缺失");
  }
  if (existsSync(overview) && !readFileSync(overview, "utf8").includes(`href="${basePath}${archive}"`)) {
    report("error", overview, "课程页缺少可用的工具包链接");
  }
}

console.log("\n📥 检查团队试点资料...");
const teamsPage = join(outDir, "teams.html");
if (existsSync(teamsPage)) {
  const html = readFileSync(teamsPage, "utf8");
  for (const file of ["team-pilot-plan.txt", "team-pilot-review.csv", "team-pilot-example.txt"]) {
    if (!html.includes(`href="${basePath}/downloads/${file}"`)) {
      report("error", teamsPage, `团队资料缺少下载入口 ${file}`);
    }
  }
}

// ── 2. 检查必须图片 ──────────────────────────────────────
console.log("\n🖼️  检查必须存在的图片资源...");
for (const img of REQUIRED_IMAGES) {
  const full = join(outDir, img);
  if (!existsSync(full)) {
    report("error", full, `图片缺失`);
  }
}

// ── 3. 收集所有 HTML 文件 ─────────────────────────────────
const htmlFiles = [];
function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (name === "_next" || name === ".git" || name === "node_modules") continue;
    const full = join(dir, name);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      walk(full);
    } else if (/\.html$/.test(name)) {
      htmlFiles.push(full);
    }
  }
}
walk(outDir);
console.log(`\n📂 找到 ${htmlFiles.length} 个 HTML 文件`);

if (htmlFiles.length === 0) {
  console.error(`❌ verify: out 目录中没有 HTML 文件`);
  process.exit(1);
}

if (htmlFiles.length < MIN_HTML_FILES) {
  console.error(`❌ verify: HTML 文件数量不足（${htmlFiles.length} < ${MIN_HTML_FILES}）`);
  console.error(`   构建可能丢失页面，请检查 next build 输出。`);
  errors++;
}

// ── 4. 检查资源路径 ──────────────────────────────────────
console.log("\n🔗 检查资源路径...");

// 匹配所有 public 目录的绝对路径引用（"/images/... " 等）
const dirPattern = PUBLIC_DIRS.join("|");

// 错误模式：引用了 public 资源但没有 basePath 前缀
// 例如："/images/foo.png" 应该是 "/ai-infra-academy/images/foo.png"
const badPathRe = new RegExp(
  `(["'])/(${dirPattern})/(?!lessons/)`,
  "g"
);

for (const htmlFile of htmlFiles) {
  const src = readFileSync(htmlFile, "utf8");
  filesChecked++;

  // 检查断链的 public 路径
  let match;
  badPathRe.lastIndex = 0;
  while ((match = badPathRe.exec(src)) !== null) {
    const quote = match[1]; // the quote character
    // Get the full path (from quote to next quote)
    const startIdx = match.index + 1; // after the opening quote
    const endIdx = src.indexOf(quote, startIdx);
    if (endIdx === -1) continue;
    const fullPath = src.slice(startIdx, endIdx);
    // If basePath is set and the path starts with a public dir but NOT with basePath, it's broken
    if (basePath && !fullPath.startsWith(basePath)) {
      const lineNum = src.slice(0, match.index).split("\n").length;
      report("error", htmlFile, `L${lineNum}: 裸路径 "${fullPath}" 缺少 basePath "${basePath}"`);
    }
  }

  // 检查图片资源是否实际存在
  const imgRe = /(?:src|href)=["']([^"']*\.(png|jpg|jpeg|gif|svg|webp|ico))["']/g;
  let imgMatch;
  while ((imgMatch = imgRe.exec(src)) !== null) {
    const imgPath = imgMatch[1];
    // 跳过 Next.js metadata icons（带 ? 查询参数）和外部资源
    if (imgPath.includes("?")) continue;
    // 只检查本地路径
    if (!imgPath.startsWith("/") || imgPath.startsWith("//") || imgPath.startsWith("/_next/")) continue;
    // 去掉 basePath 前缀
    const localPath = basePath ? imgPath.replace(basePath, "") : imgPath;
    if (!localPath.startsWith("/")) continue;
    const fullImgPath = join(outDir, localPath);
    if (!existsSync(fullImgPath)) {
      const lineNum = src.slice(0, imgMatch.index).split("\n").length;
      report("warning", htmlFile, `L${lineNum}: 图片不存在 ${imgPath}`);
    }
  }

  for (const [, href] of src.matchAll(/<a\b[^>]*\bhref=["']([^"']+)["']/g)) {
    const localPath = basePath && href.startsWith(basePath + "/") ? href.slice(basePath.length) : href;
    if (/^\/(?:workbuddy|content-creator|data-decision|code-starter|personal-brand)-camp\/lessons\//.test(localPath)) {
      const lessonPath = localPath.split(/[?#]/)[0];
      if (!href.startsWith(basePath + "/") || !existsSync(join(outDir, lessonPath + ".html"))) {
        report("error", htmlFile, `训战营课例链接无效 ${href}`);
      }
    }
    if (!localPath.startsWith("/downloads/")) continue;
    const archive = join(outDir, localPath);
    if (!existsSync(archive) || !statSync(archive).isFile() || statSync(archive).size === 0) {
      report("error", htmlFile, `下载链接目标缺失或为空 ${href}`);
    }
  }
}

// ── 5. 检查 CSS 中的图片尺寸规则 ─────────────────────────
console.log("\n🎨 检查 CSS 图片尺寸规则...");
const cssFiles = [];
function walkCss(dir) {
  for (const name of readdirSync(dir)) {
    if (name === ".git" || name === "node_modules") continue;
    const full = join(dir, name);
    const stat = statSync(full);
    if (stat.isDirectory()) walkCss(full);
    else if (/\.css$/.test(name)) cssFiles.push(full);
  }
}
const nextDir = join(outDir, "_next");
if (existsSync(nextDir)) walkCss(nextDir);

// 关键图片容器 CSS 类名 — 这些类必须包含 width 或 display 规则，否则图片会溢出
const CRITICAL_IMG_CONTAINERS = [
  "wb-intermediate-poster",
  "wb-intermediate-map",
  "beginner-course-poster",
  "beginner-course-map-poster",
  "professional-course-image",
  "professional-overview-poster",
  "home-beginner-poster",
];

let cssContent = "";
for (const f of cssFiles) {
  cssContent += readFileSync(f, "utf8") + "\n";
}

for (const cls of CRITICAL_IMG_CONTAINERS) {
  // 查找 .<class> img { ... } 规则
  const imgRuleRe = new RegExp(`\\.${cls}\\s+img\\s*\\{([^}]*)\\}`, "g");
  let m;
  let foundSizing = false;
  while ((m = imgRuleRe.exec(cssContent)) !== null) {
    const body = m[1];
    // 检查是否包含 width 或 display: block（确保图片不会溢出容器）
    if (/width\s*:/.test(body) || /display\s*:\s*block/.test(body)) {
      foundSizing = true;
      break;
    }
  }
  // 也检查容器本身是否有 overflow: hidden（防止溢出）
  const containerRe = new RegExp(`\\.${cls}\\s*\\{([^}]*)\\}`, "g");
  let containerOverflow = false;
  while ((m = containerRe.exec(cssContent)) !== null) {
    if (/overflow\s*:\s*hidden/.test(m[1])) {
      containerOverflow = true;
      break;
    }
  }

  if (!foundSizing) {
    report("error", "CSS", `.${cls} img 缺少 width 或 display: block 规则（图片可能显示异常）`);
  }
  if (!containerOverflow) {
    report("warning", "CSS", `.${cls} 缺少 overflow: hidden（图片可能溢出容器）`);
  }
}

// ── 6. 检查 _next 目录 ───────────────────────────────────
console.log("\n📦 检查 _next 资源...");
if (!existsSync(nextDir)) {
  report("error", nextDir, "_next 目录缺失（Next.js 构建可能失败）");
}

// ── 汇总 ─────────────────────────────────────────────────
console.log(`\n${"─".repeat(50)}`);
console.log(`检查了 ${filesChecked} 个 HTML 文件, ${cssFiles.length} 个 CSS 文件`);

if (errors === 0 && warnings === 0) {
  console.log(`✅ verify: 全部通过，无断链或缺失资源。`);
  if (basePath) console.log(`   basePath = ${basePath}`);
  process.exit(0);
}

if (errors > 0) {
  console.log(`\n❌ ${errors} 个错误，${warnings} 个警告`);
  console.log(`   请修复上述问题后重新构建。`);
  process.exit(1);
}

if (warnings > 0) {
  console.log(`\n⚠️ ${warnings} 个警告（非致命），建议修复`);
  process.exit(0);
}
