// 새 카드 등록을 받아도 되는 설정인지 확인한다. 이미 구독한 사람의 청구와 해지는 막지 않는다.
import { isProductionAppEnv } from "@/lib/app-env";
import { PORTONE_KEYS, usesPortone } from "./portone";

type Env = Readonly<Record<string, string | undefined>>;

const mode = (key: string) => (key.startsWith("live_") ? "live" : key.startsWith("test_") ? "test" : null);

const NO_CRON = "CRON_SECRET 이 없어 청구 작업이 돌지 않아요.";

/** 빠졌거나 어긋난 설정을 한 줄로 알려 준다. 문제가 없으면 null. 키 값은 적지 않는다. */
export function billingSetupProblem(env: Env = process.env, production = isProductionAppEnv()): string | null {
  if (usesPortone(env)) {
    const missing = PORTONE_KEYS.filter((key) => !env[key]);
    if (missing.length) return `포트원 키가 모자라요: ${missing.join(", ")}`;
    const test = env.PORTONE_TEST === "1";
    // 테스트 채널은 실제로 돈을 받지 않으므로, 운영에 두면 공짜로 Pro 가 된다.
    if (production && test) return "운영에 PORTONE_TEST 가 켜져 있어요.";
    if (!production && !test) return "개발 환경에 PORTONE_TEST=1 이 없어요. 테스트 채널만 쓸 수 있어요.";
    return production && !env.CRON_SECRET ? NO_CRON : null;
  }
  // NEXT_PUBLIC_ 값은 빌드할 때 박히므로 통째로 넘기지 않고 이름을 적어 읽는다.
  const client = env === process.env ? process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY : env.NEXT_PUBLIC_TOSS_CLIENT_KEY;
  const secret = env.TOSS_SECRET_KEY;
  if (!client || !secret) return "토스 키가 없어요.";
  const clientMode = mode(client);
  const secretMode = mode(secret);
  if (clientMode !== secretMode) return "토스 클라이언트 키와 시크릿 키의 종류(live·test)가 달라요.";
  // 테스트 키는 실제로 돈을 받지 않으므로, 운영에 두면 공짜로 Pro 가 된다.
  if (production && secretMode === "test") return "운영에 토스 테스트 키가 들어 있어요.";
  if (!production && secretMode === "live") return "개발 환경에 토스 라이브 키가 들어 있어요.";
  // 청구 작업이 돌지 못하면 가입만 되고 청구가 되지 않는다.
  if (production && !env.CRON_SECRET) return NO_CRON;
  return null;
}

/** 카드 등록을 열 수 있는지. 결제사 키는 있는데 설정이 어긋났으면 서버 로그에 까닭을 남긴다. */
export function canRegisterCard(): boolean {
  const problem = billingSetupProblem();
  if (problem && (process.env.TOSS_SECRET_KEY || usesPortone())) console.error(`[billing] 카드 등록을 막았어요: ${problem}`);
  return !problem;
}
