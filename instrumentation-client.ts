// Next 16 클라이언트 instrumentation. 브라우저 런타임 Sentry 초기화 + 라우터 전환 트레이싱.
// DSN 미설정 시 enabled:false → 완전 no-op.
import * as Sentry from "@sentry/nextjs";
import { explicitAppEnv } from "@/lib/app-env";
import { sentryPrivacy } from "@/lib/sentry-privacy";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

Sentry.init({
  dsn,
  enabled: Boolean(dsn),
  // NEXT_PUBLIC_APP_ENV 우선 (개발 서버도 VERCEL_ENV 는 production).
  // 클라에서는 Vercel 시스템 변수를 NEXT_PUBLIC_ 로 노출해야 읽힘. 로컬은 NODE_ENV.
  environment: explicitAppEnv() ?? process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV,
  tracesSampleRate: process.env.NODE_ENV === "development" ? 1.0 : 0.1,
  sendDefaultPii: false,
  ...sentryPrivacy,
  // 이 스프린트에선 Session Replay 미포함 (replaysSessionSampleRate 미설정 = 0).
});

// App Router 클라 네비게이션을 트레이싱에 연결.
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
