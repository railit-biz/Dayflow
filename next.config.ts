import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";
import pkg from "./package.json";

// 모든 응답에 붙이는 보안 헤더. 스크립트·연결을 막는 CSP 는 넣지 않는다
// (포트원 SDK, Supabase, Sentry, Google 프로필 사진, 메모의 외부 이미지가 막힐 수 있다).
const securityHeaders = [
  // 다른 사이트가 이 화면을 iframe 에 넣지 못하게 한다. 우리 화면이 카카오페이 결제창을 여는 것은 막지 않는다.
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // 쓰지 않는 기기 기능만 끈다. 결제(payment)·복사(clipboard-write)·패스키는 막지 않는다.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // 미리 받은 메뉴 화면을 30분 동안 다시 받지 않는다(기본 5분). 내용은 화면이 뜬 뒤 따로 읽는다.
  experimental: { staleTimes: { static: 1800 } },
  // Next 16: next lint 제거. lint 는 npm run lint 가 담당.
  typescript: { ignoreBuildErrors: false },
  // package.json version 을 클라이언트에 build-time 주입 (앱 정보 표시용).
  env: {
    NEXT_PUBLIC_APP_VERSION: pkg.version,
  },
  // 비밀 링크 페이지(app/guide)가 실행 중에 읽는 문서를 배포본에 넣는다.
  outputFileTracingIncludes: { "/guide/[token]": ["./docs/wiki/overview.md"] },
  headers: async () => [{ source: "/:path*", headers: securityHeaders }],
};

// DSN 미설정 시 Sentry 빌드 래핑을 건너뛴다 — dev/CI 빌드 오버헤드·소스맵 업로드 시도 제거.
// 런타임 SDK(instrumentation*) 는 enabled:false 로 이미 no-op 이라 안전.
const sentryEnabled = Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN);

export default sentryEnabled
  ? withSentryConfig(nextConfig, {
      org: process.env.SENTRY_ORG,
      project: process.env.SENTRY_PROJECT,
      authToken: process.env.SENTRY_AUTH_TOKEN, // 미설정 시 소스맵 업로드만 스킵.
      silent: !process.env.CI, // 소스맵 업로드 로그는 CI 에서만.
      widenClientFileUpload: true,
      // v10: 소스맵은 업로드 후 자동 삭제(기본) — 배포 번들에 노출 안 됨.
      // (disableLogger 는 Turbopack 미지원이라 생략 — Next 16 기본 빌더가 Turbopack.)
    })
  : nextConfig;
