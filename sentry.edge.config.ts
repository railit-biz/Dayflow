// Sentry Edge 런타임(proxy·edge route) 초기화. instrumentation.ts 의 register() 가 로드.
// DSN 미설정 시 enabled:false → 완전 no-op.
import * as Sentry from "@sentry/nextjs";
import { explicitAppEnv } from "@/lib/app-env";
import { sentryPrivacy } from "@/lib/sentry-privacy";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

Sentry.init({
  dsn,
  enabled: Boolean(dsn),
  // NEXT_PUBLIC_APP_ENV 우선 (개발 서버도 VERCEL_ENV 는 production). 자세한 건 sentry.server.config.ts.
  environment: explicitAppEnv() ?? process.env.VERCEL_ENV ?? process.env.NODE_ENV,
  tracesSampleRate: process.env.NODE_ENV === "development" ? 1.0 : 0.1,
  sendDefaultPii: false,
  ...sentryPrivacy,
});
