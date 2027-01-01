// 새 결제 수단 등록을 받아도 되는 설정인지 확인한다. 이미 구독한 사람의 청구와 해지는 막지 않는다.
import { isProductionAppEnv } from "@/lib/app-env";
import { PORTONE_KEYS, usesPortone } from "./portone";

type Env = Readonly<Record<string, string | undefined>>;

/** 빠졌거나 어긋난 설정을 한 줄로 알려 준다. 문제가 없으면 null. 키 값은 적지 않는다. */
export function billingSetupProblem(env: Env = process.env, production = isProductionAppEnv()): string | null {
  const missing = PORTONE_KEYS.filter((key) => !env[key]);
  if (missing.length) return `포트원 키가 모자라요: ${missing.join(", ")}`;
  const test = env.PORTONE_TEST === "1";
  // 테스트 채널은 실제로 돈을 받지 않으므로, 운영에 두면 공짜로 Pro 가 된다.
  if (production && test) return "운영에 PORTONE_TEST 가 켜져 있어요.";
  if (!production && !test) return "개발 환경에 PORTONE_TEST=1 이 없어요. 테스트 채널만 쓸 수 있어요.";
  // 청구 작업이 돌지 못하면 가입만 되고 청구가 되지 않는다.
  return production && !env.CRON_SECRET ? "CRON_SECRET 이 없어 청구 작업이 돌지 않아요." : null;
}

/** 결제 수단 등록을 열 수 있는지. 키는 있는데 설정이 어긋났으면 서버 로그에 까닭을 남긴다. */
export function canRegisterCard(): boolean {
  const problem = billingSetupProblem();
  if (problem && usesPortone()) console.error(`[billing] 결제 수단 등록을 막았어요: ${problem}`);
  return !problem;
}
