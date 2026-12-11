import type { MetadataRoute } from "next";
import { siteBaseUrl } from "./sitemap";

export const revalidate = 86400;

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
    },
    sitemap: `${siteBaseUrl()}/sitemap.xml`,
  };
}
