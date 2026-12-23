import type { MetadataRoute } from "next";
import { isProductionAppEnv } from "@/lib/app-env";
import { getSiteUrl } from "@/lib/site-url";

export default function robots(): MetadataRoute.Robots {
  // 개발 서버는 검색엔진에 노출하지 않는다 — 전부 막고 sitemap·host 도 알리지 않는다.
  if (!isProductionAppEnv()) {
    return { rules: [{ userAgent: "*", disallow: "/" }] };
  }
  const base = getSiteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // /auth/callback 은 메일·OAuth 링크 전용, /reset-password 는 메일 링크로만 들어오는 화면.
        disallow: ["/dashboard/", "/api/", "/auth/", "/reset-password"],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
