/**
 * GitHub Pages 构建流水线：build → fix paths → verify
 *
 * 用法：npm run build:pages（生成客服知识库、构建并验证）
 * 已有静态导出时运行 node scripts/build-pages.mjs，只执行路径修复与验证。
 *
 * 自动设置 NEXT_PUBLIC_BASE_PATH 并依次执行：
 *   1. fix-static-paths.mjs（给裸路径加 basePath 前缀）
 *   2. verify-static-build.mjs（验证构建产物完整性）
 */
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const scriptDir = __dirname;

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "/ai-infra-academy";
const env = { ...process.env, NEXT_PUBLIC_BASE_PATH: basePath };
const webDir = resolve(scriptDir, "..");
const outDir = resolve(webDir, env.NEXT_BUILD_DIR || "out");

console.log(`\n🔧 build-pages: basePath = ${basePath}\n`);

if (process.argv.includes("--build")) {
  execFileSync(process.execPath, [join(webDir, "node_modules", "next", "dist", "bin", "next"), "build"], {
    cwd: webDir,
    env,
    stdio: "inherit",
  });
}

// Step 1: Fix static paths
console.log("── Step 1: Fix static paths ──");
try {
  execFileSync(process.execPath, [join(scriptDir, "fix-static-paths.mjs"), outDir], {
    env,
    stdio: "inherit",
    timeout: 30_000,
  });
} catch (e) {
  console.error("\n❌ fix-static-paths 失败，中止部署。");
  process.exit(1);
}

// Step 2: Verify build output
console.log("\n── Step 2: Verify build output ──");
try {
  execFileSync(process.execPath, [join(scriptDir, "verify-static-build.mjs"), outDir], {
    env,
    stdio: "inherit",
    timeout: 60_000,
  });
} catch (e) {
  console.error("\n❌ verify-static-build 失败，请检查上方错误并修复。");
  process.exit(1);
}

console.log("\n✅ build-pages: 全部通过，可以部署。");
