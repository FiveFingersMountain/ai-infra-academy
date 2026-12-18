/**
 * fix-static-paths.mjs & verify-static-build.mjs 单元测试
 *
 * 使用 Node.js 内置 test runner（node --test），无需额外依赖。
 * 用法：node --test scripts/static-paths.test.mjs
 *
 * 测试覆盖：
 *   1. fix-static-paths 核心逻辑（裸路径修复）
 *   2. fix-static-paths 环境变量缺失时的行为
 *   3. verify-static-build 对正确/错误产物的检测
 *   4. 边界情况（空目录、特殊字符、已修复路径不被二次修改）
 */
import { test, describe, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";

// ── 辅助函数 ──────────────────────────────────────────────

/** 创建临时 out 目录，模拟 next build 产物 */
function createFakeOut() {
  const dir = mkdtempSync(join(tmpdir(), "academy-test-"));
  return dir;
}

/** 在 out 目录中写入 HTML 文件 */
function writeHtml(outDir, relPath, content) {
  const full = join(outDir, relPath);
  mkdirSync(join(full, ".."), { recursive: true });
  writeFileSync(full, content, "utf8");
}

/** 在 out 目录中写入任意文件 */
function writeFile(outDir, relPath, content) {
  const full = join(outDir, relPath);
  mkdirSync(join(full, ".."), { recursive: true });
  writeFileSync(full, content, "utf8");
}

/** 运行 fix-static-paths.mjs */
function runFix(outDir, env = {}) {
  const script = new URL("./fix-static-paths.mjs", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
  return execFileSync("node", [script, outDir], {
    env: { ...process.env, ...env },
    encoding: "utf8",
    timeout: 10_000,
    stdio: ["pipe", "pipe", "pipe"],
  });
}

/** 运行 verify-static-build.mjs，返回 { code, stdout, stderr } */
function runVerify(outDir, env = {}) {
  const script = new URL("./verify-static-build.mjs", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
  try {
    const stdout = execFileSync("node", [script, outDir], {
      env: { ...process.env, ...env },
      encoding: "utf8",
      timeout: 10_000,
      stdio: ["pipe", "pipe", "pipe"],
    });
    return { code: 0, stdout, stderr: "" };
  } catch (e) {
    return { code: e.status, stdout: e.stdout || "", stderr: e.stderr || "" };
  }
}

/** 创建完整的最小有效产物（满足 verify 所有硬性要求） */
function createValidOut(outDir, basePath = "/ai-infra-academy") {
  // 必须页面
  writeHtml(outDir, "index.html", `<img src="${basePath}/images/hero.png">`);
  writeHtml(outDir, "courses.html", `<p>课程列表</p>`);
  writeHtml(outDir, "course-materials.html", "<p>课程海报与路线图</p>");
  writeHtml(outDir, "workbuddy.html", `<p>WorkBuddy</p>`);
  writeHtml(outDir, "workbuddy-camp.html", `<p>Camp</p>`);
  writeHtml(outDir, "about.html", `<p>关于</p>`);
  writeHtml(outDir, "support.html", `<p>客服与课程咨询</p>`);
  writeHtml(outDir, "guided-practice/meeting-actions.html", "<p>会议行动清单</p>");
  const teamFiles = ["team-pilot-plan.txt", "team-pilot-review.csv", "team-pilot-example.txt"];
  writeHtml(outDir, "teams.html", teamFiles.map((file) => `<a href="${basePath}/downloads/${file}" download>${file}</a>`).join(""));
  for (const file of teamFiles) {
    writeFile(outDir, `downloads/${file}`, "sample");
  }
  for (const track of ["analytics", "automation", "ppt", "writing", "agents"]) {
    const archive = `downloads/wb-${track}-kit.zip`;
    writeHtml(outDir, `workbuddy-${track}.html`, `<a href="${basePath}/${archive}" download>工具包</a>`);
    writeFile(outDir, archive, "mock archive");
  }
  // 必须图片
  const imgDirs = [
    "images/intermediate-courses",
  ];
  const imgFiles = [
    "overview.webp", "wb-analytics.webp", "wb-automation.webp",
    "wb-ppt.webp", "wb-writing.webp", "wb-agents.webp",
  ];
  for (const img of imgFiles) {
    writeFile(outDir, `images/intermediate-courses/${img}`, "fake-image-data");
  }
  const beginnerFiles = [
    "overview.webp", "workbuddy-basics.webp", "content-creator.webp",
    "data-decision.webp", "code-starter.webp", "personal-brand.webp",
  ];
  for (const img of beginnerFiles) {
    writeFile(outDir, `images/beginner-courses/${img}`, "fake-image-data");
  }
  // _next 目录 + CSS（包含正确的图片尺寸规则）
  mkdirSync(join(outDir, "_next", "static", "chunks"), { recursive: true });
  writeFileSync(join(outDir, "_next", "static", "chunks", "main.js"), "// main");
  writeFileSync(join(outDir, "_next", "static", "chunks", "styles.css"), `
    .wb-intermediate-poster{display:block;overflow:hidden;background:#edf2f4}
    .wb-intermediate-poster img{display:block;width:100%;height:auto}
    .wb-intermediate-map{overflow:hidden;border-radius:10px}
    .wb-intermediate-map img{display:block;width:100%;height:auto}
    .beginner-course-poster{display:block;overflow:hidden;background:#edf2f4}
    .beginner-course-poster img{display:block;width:100%;height:auto}
    .beginner-course-map-poster{overflow:hidden;border-radius:10px}
    .beginner-course-map-poster img{display:block;width:100%;height:auto}
    .professional-course-image{align-self:stretch;overflow:hidden;background:#eff7f9}
    .professional-course-image img{display:block;width:100%;height:100%;object-fit:cover}
    .professional-overview-poster{overflow:hidden;margin:0;border:1px solid #d6e7eb}
    .professional-overview-poster img{display:block;width:100%;height:auto}
    .home-beginner-poster{display:block;overflow:hidden;border:1px solid #d4e2e5}
    .home-beginner-poster img{display:block;width:100%;height:auto}
  `);
  // 补足够多 HTML 文件（满足 MIN_HTML_FILES=200）
  for (let i = 0; i < 200; i++) {
    writeHtml(outDir, `lesson-${String(i).padStart(3, "0")}.html`, `<p>Lesson ${i}</p>`);
  }
}

/** 清理临时目录 */
function cleanup(dir) {
  try { rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ }
}

// ── 测试：fix-static-paths 核心逻辑 ──────────────────────

describe("fix-static-paths 核心修复", () => {
  let outDir;
  const BASE = "/ai-infra-academy";

  beforeEach(() => { outDir = createFakeOut(); });
  afterEach(() => { cleanup(outDir); });

  test("修复裸 /images/ 路径", () => {
    writeHtml(outDir, "index.html",
      `<img src="/images/hero.png" alt="hero">`
    );
    const out = runFix(outDir, { NEXT_PUBLIC_BASE_PATH: BASE });
    assert.match(out, /fixed 1 paths/);
    const html = readFileSync(join(outDir, "index.html"), "utf8");
    assert.ok(html.includes(`${BASE}/images/hero.png`), "路径应被加上 basePath 前缀");
    assert.ok(!html.includes(`src="/images/hero.png"`), "裸路径应被消除");
  });

  test("修复裸 /workbuddy-camp/ 路径", () => {
    writeHtml(outDir, "camp.html",
      `<img src="/workbuddy-camp/banner.webp">`
    );
    runFix(outDir, { NEXT_PUBLIC_BASE_PATH: BASE });
    const html = readFileSync(join(outDir, "camp.html"), "utf8");
    assert.ok(html.includes(`${BASE}/workbuddy-camp/banner.webp`));
  });

  test("已修复路径不被二次修改（幂等性）", () => {
    writeHtml(outDir, "index.html",
      `<img src="${BASE}/images/hero.png">`
    );
    const out = runFix(outDir, { NEXT_PUBLIC_BASE_PATH: BASE });
    assert.match(out, /fixed 0 paths/);
    const html = readFileSync(join(outDir, "index.html"), "utf8");
    assert.ok(!html.includes(`${BASE}${BASE}/`), "不应出现双重 basePath");
  });

  test("修复单引号路径", () => {
    writeHtml(outDir, "page.html",
      `<img src='/images/photo.jpg'>`
    );
    runFix(outDir, { NEXT_PUBLIC_BASE_PATH: BASE });
    const html = readFileSync(join(outDir, "page.html"), "utf8");
    assert.ok(html.includes(`src='${BASE}/images/photo.jpg'`));
  });

  test("修复多个 public 目录路径", () => {
    writeHtml(outDir, "page.html", [
      `<img src="/images/a.png">`,
      `<a href="/code/example.py">`,
      `<a href="/labs/data.zip">`,
    ].join("\n"));
    const out = runFix(outDir, { NEXT_PUBLIC_BASE_PATH: BASE });
    assert.match(out, /fixed 3 paths/);
  });

  test("不修改 _next 路径和站内路由", () => {
    writeHtml(outDir, "page.html", [
      `<script src="/_next/static/chunk.js"></script>`,
      `<a href="/courses">课程</a>`,
      `<a href="/workbuddy-analytics">数据分析</a>`,
      `<script>const lesson = "/workbuddy-camp/lessons/quality-verification";</script>`,
    ].join("\n"));
    const out = runFix(outDir, { NEXT_PUBLIC_BASE_PATH: BASE });
    assert.match(out, /fixed 0 paths/);
  });

  test("多个 HTML 文件同时修复", () => {
    writeHtml(outDir, "a.html", `<img src="/images/a.png">`);
    writeHtml(outDir, "sub/b.html", `<img src="/images/b.png">`);
    writeHtml(outDir, "sub/deep/c.html", `<img src="/code/c.py">`);
    const out = runFix(outDir, { NEXT_PUBLIC_BASE_PATH: BASE });
    assert.match(out, /fixed 3 paths in 3\/3 files/);
  });
});

test("中级课程工具包缺失时阻止发布", () => {
  const outDir = createFakeOut();
  const basePath = "/academy";
  try {
    createValidOut(outDir, basePath);
    rmSync(join(outDir, "downloads", "wb-analytics-kit.zip"));
    const result = runVerify(outDir, { NEXT_PUBLIC_BASE_PATH: basePath });
    assert.equal(result.code, 1);
    assert.match(result.stdout, /wb-analytics-kit\.zip: 课程工具包缺失/);
  } finally {
    cleanup(outDir);
  }
});

test("团队验收表下载指向缺失文件时阻止发布", () => {
  const outDir = createFakeOut();
  const basePath = "/academy";
  try {
    createValidOut(outDir, basePath);
    rmSync(join(outDir, "downloads", "team-pilot-review.csv"));
    const result = runVerify(outDir, { NEXT_PUBLIC_BASE_PATH: basePath });
    assert.equal(result.code, 1);
    assert.match(result.stdout, /下载链接目标缺失或为空 .*\/team-pilot-review\.csv/);
  } finally {
    cleanup(outDir);
  }
});

// ── 测试：fix-static-paths 环境变量缺失 ──────────────────

describe("fix-static-paths 环境变量检查", () => {
  let outDir;

  beforeEach(() => { outDir = createFakeOut(); });
  afterEach(() => { cleanup(outDir); });

  test("NEXT_PUBLIC_BASE_PATH 未设置时报错退出", () => {
    writeHtml(outDir, "index.html", `<p>hello</p>`);
    assert.throws(() => {
      runFix(outDir, { NEXT_PUBLIC_BASE_PATH: "" });
    }, "应该因缺少环境变量而退出");
  });

  test("out 目录不存在时报错退出", () => {
    cleanup(outDir); // 删除目录
    assert.throws(() => {
      runFix(outDir, { NEXT_PUBLIC_BASE_PATH: "/test" });
    }, "应该因 out 不存在而退出");
  });
});

// ── 测试：verify-static-build 产物验证 ───────────────────

describe("verify-static-build 产物验证", () => {
  let outDir;
  const BASE = "/ai-infra-academy";

  beforeEach(() => { outDir = createFakeOut(); });
  afterEach(() => { cleanup(outDir); });

  test("正确产物验证通过", () => {
    createValidOut(outDir, BASE);
    const result = runVerify(outDir, { NEXT_PUBLIC_BASE_PATH: BASE });
    assert.equal(result.code, 0, `正确产物应通过验证。\nstdout: ${result.stdout}\nstderr: ${result.stderr}`);
    assert.match(result.stdout, /全部通过|个警告/);
  });

  test("裸路径被检出", () => {
    createValidOut(outDir, BASE);
    // 覆盖 index.html，引入裸路径
    writeHtml(outDir, "index.html",
      `<img src="/images/broken.png">`
    );
    const result = runVerify(outDir, { NEXT_PUBLIC_BASE_PATH: BASE });
    assert.equal(result.code, 1, "裸路径应导致验证失败");
    assert.match(result.stdout + result.stderr, /裸路径.*缺少 basePath/);
  });

  test("缺少必要页面被检出", () => {
    // 只有 index.html，缺少其他必要页面
    writeHtml(outDir, "index.html", `<p>only index</p>`);
    const result = runVerify(outDir, { NEXT_PUBLIC_BASE_PATH: BASE });
    assert.equal(result.code, 1, "缺少页面应导致验证失败");
    assert.match(result.stdout + result.stderr, /页面缺失/);
  });

  test("缺少必要图片被检出", () => {
    createValidOut(outDir, BASE);
    // 删除一张关键图片
    rmSync(join(outDir, "images/intermediate-courses/wb-analytics.webp"));
    const result = runVerify(outDir, { NEXT_PUBLIC_BASE_PATH: BASE });
    assert.equal(result.code, 1, "缺少图片应导致验证失败");
    assert.match(result.stdout + result.stderr, /图片缺失/);
  });

  test("CSS 图片尺寸规则缺失被检出", () => {
    createValidOut(outDir, BASE);
    // 替换 CSS 为不含图片尺寸规则的内容
    writeFileSync(
      join(outDir, "_next", "static", "chunks", "styles.css"),
      `.wb-intermediate-poster{background:#edf2f4}` // 没有 img 规则
    );
    const result = runVerify(outDir, { NEXT_PUBLIC_BASE_PATH: BASE });
    assert.equal(result.code, 1, "CSS 缺少图片尺寸规则应导致验证失败");
    assert.match(result.stdout + result.stderr, /缺少 width 或 display: block/);
  });

  test("空 out 目录报错", () => {
    const result = runVerify(outDir, { NEXT_PUBLIC_BASE_PATH: BASE });
    assert.equal(result.code, 1, "空目录应导致验证失败");
  });
});

// ── 测试：集成场景（模拟 CI 流水线） ─────────────────────

describe("集成场景：修复 → 验证流水线", () => {
  let outDir;
  const BASE = "/ai-infra-academy";

  beforeEach(() => { outDir = createFakeOut(); });
  afterEach(() => { cleanup(outDir); });

  test("fix 修复后 verify 通过", () => {
    // 创建完整的有效产物
    createValidOut(outDir, BASE);
    // 但 index.html 中有裸路径（模拟 next build 产物）
    writeHtml(outDir, "index.html",
      `<img src="/images/hero.png"><img src="/workbuddy-camp/banner.webp">`
    );

    // Step 1: 修复路径
    runFix(outDir, { NEXT_PUBLIC_BASE_PATH: BASE });

    // Step 2: 验证（应该通过）
    const result = runVerify(outDir, { NEXT_PUBLIC_BASE_PATH: BASE });
    assert.equal(result.code, 0, `fix 后 verify 应通过。\nstdout: ${result.stdout}\nstderr: ${result.stderr}`);
  });

  test("未运行 fix 时 verify 能发现问题", () => {
    createValidOut(outDir, BASE);
    // 覆盖 index.html，使用裸路径
    writeHtml(outDir, "index.html",
      `<img src="/images/hero.png">`
    );

    // 直接验证（不修复）
    const result = runVerify(outDir, { NEXT_PUBLIC_BASE_PATH: BASE });
    assert.equal(result.code, 1, "未修复时 verify 应失败");
  });
});
