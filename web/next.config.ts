import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

const nextConfig: NextConfig = {
  // Keep a production preview build separate from the running dev server.
  distDir: process.env.NEXT_BUILD_DIR || ".next",
  allowedDevOrigins: ["localhost", "127.0.0.1"],
  // 静态导出：本站无 API 路由/服务端渲染，可直接导出为纯静态站点，
  // 托管到 GitHub Pages 等国内可访问平台，供国内手机访问。
  // （cacheComponents/partialPrefetching 依赖 Node 运行时，与 output:export 冲突，已移除）
  // basePath：站点部署在 github.io 的 /academy 子路径（与淘淘作业辅导共仓库），
  // 由构建时的 NEXT_PUBLIC_BASE_PATH 控制（GitHub Pages 传 /academy，Vercel 根路径留空）。
  // Link / next/image / _next 资源会自动带上该前缀；public 手写绝对路径见 scripts/fix-static-paths.mjs。
  output: "export",
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || "",
  images: { unoptimized: true },
};

export default function config(phase: string): NextConfig {
  return {
    ...nextConfig,
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? ".next-development" : nextConfig.distDir,
  };
}
