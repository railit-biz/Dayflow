// 운영자가 Pro 결제를 환불하는 스크립트. 사용법은 `pnpm billing:refund --help`.
//
// - 기본은 조회와 계산만 한다. --execute 를 적어야 결제사에 취소를 요청하고 DB 에 쓴다.
// - 환경 변수는 --env 로 적은 파일에서만 읽는다. 셸에 남아 있던 값이나 .env 로 엉뚱한 DB 에 붙지 않게 한다.
// - 계산·취소·반영은 scripts/lib/refund-command.ts 에 있다.
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { checkTarget, parseRefundArgs, runRefund, USAGE } from "./lib/refund-command";

async function main(): Promise<0 | 1> {
  const argv = process.argv.slice(2);
  if (argv.includes("--help") || argv.includes("-h")) {
    console.log(USAGE);
    return 0;
  }
  const args = parseRefundArgs(argv);
  if (!args.ok) {
    console.error(`${args.message}\n\n${USAGE}`);
    return 1;
  }
  let file: string;
  try {
    file = readFileSync(args.options.env, "utf8");
  } catch {
    console.error(`환경 파일을 읽지 못했어요: ${args.options.env}`);
    return 1;
  }
  const target = checkTarget(parseEnv(file), args.options.live);
  if (!target.ok) {
    console.error(target.message);
    return 1;
  }
  console.log(target.summary);
  Object.assign(process.env, target.env);

  // 결제 서버 코드가 process.env 를 읽으므로 값을 정한 뒤에 불러온다.
  const { billingDepsFromEnv } = await import("../src/lib/billing/server");
  const deps = billingDepsFromEnv();
  if (!deps) {
    console.error("결제 설정이 부족해요.");
    return 1;
  }
  return runRefund(deps, args.options, (line) => console.log(line));
}

main().then(
  (code) => { process.exitCode = code; },
  (error: unknown) => {
    // Supabase 오류는 Error 인스턴스가 아닌 객체로도 온다.
    const message = error && typeof error === "object" && "message" in error ? String(error.message) : String(error);
    console.error(`실행하지 못했어요: ${message}`);
    process.exitCode = 1;
  },
);
