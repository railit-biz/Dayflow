// 두 서버와 테스트가 함께 쓰는 주소와 가짜 키. 실제 서비스의 값이 아니다.
const APP_PORT = 3212;
const BACKEND_PORT = 3213;

export const APP_URL = `http://localhost:${APP_PORT}`;
export const BACKEND_URL = `http://127.0.0.1:${BACKEND_PORT}`;

export const KEYS = {
  anon: "e2e-anon",
  serviceRole: "e2e-service-role",
  portoneStore: "e2e-portone-store",
  portoneChannel: "e2e-portone-channel",
  portoneSecret: "e2e-portone-secret",
  cron: "e2e-cron",
  googleClient: "e2e-google-client",
  googleSecret: "e2e-google-secret",
};

/**
 * 앱을 빌드하고 띄울 때 쓰는 환경 변수. Next 는 이미 정해진 값을 .env 로 덮지 않으므로,
 * 앱이 읽는 값을 빠짐없이 적어 개발자 컴퓨터의 .env 가 섞이지 않게 한다.
 */
export const APP_ENV: Record<string, string> = {
  NEXT_PUBLIC_SUPABASE_URL: BACKEND_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: KEYS.anon,
  SUPABASE_SERVICE_ROLE_KEY: KEYS.serviceRole,
  PORTONE_STORE_ID: KEYS.portoneStore,
  PORTONE_CHANNEL_KEY: KEYS.portoneChannel,
  PORTONE_API_SECRET: KEYS.portoneSecret,
  PORTONE_WEBHOOK_SECRET: "whsec_ZTJlLXBvcnRvbmUtd2ViaG9vaw==",
  // 운영 빌드라 켜면 등록이 닫힌다. 그래서 LIVE 채널로 흉내 낸다.
  PORTONE_TEST: "",
  CRON_SECRET: KEYS.cron,
  GOOGLE_CALENDAR_CLIENT_ID: KEYS.googleClient,
  GOOGLE_CALENDAR_CLIENT_SECRET: KEYS.googleSecret,
  GOOGLE_CALENDAR_TOKEN_KEY: "e2".repeat(32),
  DAYFLOW_PASSWORD_RECOVERY_SECRET: "e2e-recovery",
  NEXT_PUBLIC_SITE_URL: APP_URL,
  NEXT_PUBLIC_APP_ENV: "",
  NEXT_PUBLIC_DAYFLOW_DEMO: "",
  NEXT_PUBLIC_SHOW_TWEAKS: "",
  NEXT_PUBLIC_SENTRY_DSN: "",
  SENTRY_ORG: "",
  SENTRY_PROJECT: "",
  SENTRY_AUTH_TOKEN: "",
  NEXT_TELEMETRY_DISABLED: "1",
  /** block-network.mjs 가 읽는다. 앱 코드는 쓰지 않는다. */
  E2E_BACKEND_URL: BACKEND_URL,
};
