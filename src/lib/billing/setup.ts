// 새 카드 등록을 받아도 되는 설정인지 확인한다. 이미 구독한 사람의 청구와 해지는 막지 않는다.
import { isProductionAppEnv } from "@/lib/app-env";

type Env = Readonly<Record<string, string | undefined>>;

const mode = (key: string) => (key.startsWith("live_") ? "live" : key.startsWith("test_") ? "test" : null);

/** 빠졌거나 어긋난 설정을 한 줄로 알려 준다. 문제가 없으면 null. 키 값은 적지 않는다. */
export function billingSetupProblem(env: Env = process.env, production = isProductionAppEnv()): string | null {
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
  if (production && !env.CRON_SECRET) return "CRON_SECRET 이 없어 청구 작업이 돌지 않아요.";
  return null;
}

/** 카드 등록을 열 수 있는지. 토스 키는 있는데 설정이 어긋났으면 서버 로그에 까닭을 남긴다. */
export function canRegisterCard(): boolean {
  const problem = billingSetupProblem();
  if (problem && process.env.TOSS_SECRET_KEY) console.error(`[billing] 카드 등록을 막았어요: ${problem}`);
  return !problem;
}
