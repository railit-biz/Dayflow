import type { MetadataRoute } from "next";
import { isProductionAppEnv } from "@/lib/app-env";
import { getSiteUrl } from "@/lib/site-url";
import { PRIVACY_PATH, TERMS_PATH, isLegalReady } from "@/lib/legal";
import { IMAGE_TOOLS_PUBLIC } from "@/lib/feature-flags";

export default function sitemap(): MetadataRoute.Sitemap {
  // 개발 서버는 검색엔진에 알릴 주소가 없다 (robots 에서도 전부 막는다).
  if (!isProductionAppEnv()) return [];
  const base = getSiteUrl();
  const now = new Date();
  return [
    { url: `${base}/`, lastModified: now, changeFrequency: "weekly", priority: 1.0 },
    ...(IMAGE_TOOLS_PUBLIC
      ? ([
          { url: `${base}/tools/crop`, lastModified: now, changeFrequency: "monthly", priority: 0.9 },
          { url: `${base}/tools/pdf`, lastModified: now, changeFrequency: "monthly", priority: 0.9 },
        ] as MetadataRoute.Sitemap)
      : []),
    { url: `${base}/login`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/signup`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    ...(isLegalReady()
      ? [TERMS_PATH, PRIVACY_PATH].map((path) => ({
          url: `${base}${path}`, lastModified: now, changeFrequency: "yearly" as const, priority: 0.2,
        }))
      : []),
    { url: `${base}/forgot`, lastModified: now, changeFrequency: "yearly", priority: 0.2 },
  ];
}
