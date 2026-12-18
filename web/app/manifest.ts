import type { MetadataRoute } from "next";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: `${basePath}/admin`,
    name: "HoBel AI Academy 运维工作台",
    short_name: "HoBel 运维",
    description: "移动处理客服工单、课程审核和日常运维",
    start_url: `${basePath}/admin`,
    scope: `${basePath || "/"}${basePath ? "/" : ""}`,
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    background_color: "#f5f7fb",
    theme_color: "#172554",
    icons: [
      { src: `${basePath}/admin-icon.svg`, sizes: "any", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}
