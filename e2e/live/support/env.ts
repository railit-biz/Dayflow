// 두 서버와 테스트가 함께 쓰는 주소와 가짜 키. 실제 서비스의 값이 아니다.
const APP_PORT = 3212;
const BACKEND_PORT = 3213;
const PORTONE_APP_PORT = 3214;

export const APP_URL = `http://localhost:${APP_PORT}`;
/** 같은 빌드를 포트원 키로 띄운 두 번째 앱 서버. */
export const PORTONE_APP_URL = `http://localhost:${PORTONE_APP_PORT}`;
export const BACKEND_URL = `http://127.0.0.1:${BACKEND_PORT}`;

export const KEYS = {
  anon: "e2e-anon",
  serviceRole: "e2e-service-role",
  tossClient: "e2e-toss-client",
  tossSecret: "e2e-toss-secret",
  portoneStore: "e2e-portone-store",
  portoneChannel: "e2e-portone-channel",
  portoneSecret: "e2e-portone-secret",
  cron: "e2e-cron",
};

/**
 * 앱을 빌드하고 띄울 때 쓰는 환경 변수. Next 는 이미 정해진 값을 .env 로 덮지 않으므로,
 * 앱이 읽는 값을 빠짐없이 적어 개발자 컴퓨터의 .env 가 섞이지 않게 한다.
 */
export const APP_ENV: Record<string, string> = {
  NEXT_PUBLIC_SUPABASE_URL: BACKEND_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: KEYS.anon,
  SUPABASE_SERVICE_ROLE_KEY: KEYS.serviceRole,
  NEXT_PUBLIC_TOSS_CLIENT_KEY: KEYS.tossClient,
  TOSS_SECRET_KEY: KEYS.tossSecret,
  PORTONE_STORE_ID: "",
  PORTONE_CHANNEL_KEY: "",
  PORTONE_API_SECRET: "",
  PORTONE_WEBHOOK_SECRET: "",
  PORTONE_TEST: "",
  CRON_SECRET: KEYS.cron,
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

/**
 * 포트원 변수는 서버가 실행 중에 읽으므로 다시 빌드하지 않고 값만 바꿔 띄운다. 토스 키가 함께 있어도 포트원을 써야 한다.
 * 운영 빌드라 PORTONE_TEST 를 켜면 등록이 닫힌다. 그래서 LIVE 채널로 흉내 낸다.
 */
export const PORTONE_APP_ENV: Record<string, string> = {
  ...APP_ENV,
  PORTONE_STORE_ID: KEYS.portoneStore,
  PORTONE_CHANNEL_KEY: KEYS.portoneChannel,
  PORTONE_API_SECRET: KEYS.portoneSecret,
  PORTONE_WEBHOOK_SECRET: "whsec_ZTJlLXBvcnRvbmUtd2ViaG9vaw==",
};
