import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { checkTarget, maskHost, parseRefundArgs, runRefund } from "../../scripts/lib/refund-command";
import { paidEnv, type Env } from "./billing-fake";

const ORDER = "pro_order_0001";

async function run(env: Env, ...args: string[]) {
  const parsed = parseRefundArgs([ORDER, "--env", "x", ...args]);
  assert.ok(parsed.ok, parsed.ok ? "" : parsed.message);
  const lines: string[] = [];
  const code = await runRefund(env.deps, parsed.options, (line) => lines.push(line));
  return { code, text: lines.join("\n") };
}
/** DB·결제사의 지금 상태. 미리 보기가 아무것도 바꾸지 않는지 비교한다. */
const snapshot = (env: Env) => JSON.stringify([[...env.rows], [...env.payments], [...env.refunds], [...env.remote], env.cancels, env.deleted, env.profile]);

test("필수 옵션이 빠지거나 겹치면 실행하지 않는다", () => {
  const base = [ORDER, "--env", "x"];
  const bad: string[][] = [
    ["--env", "x", "--used"], [ORDER, "--used"], base, [...base, "--used", "--unused"], [...base, "--used", "--keep-pro", "--end-pro"],
    [...base, "--used", "--amount", "1000"], [...base, "--used", "--amount", "0", "--reason", "r"], [...base, "--used", "--amount", "10.5", "--reason", "r"],
    [...base, "--used", "--amount", "-5", "--reason", "r"], [...base, "--used", "--reason", "  "], [...base, "--used", "--reason", "가".repeat(201)],
    [...base, "--used", "--refunded", "100"], [...base, "--sync", "--used"], [...base, "--sync", "--amount", "1"], [...base, "--used", "--unknown"],
    [ORDER, "pro_order_0002", "--env", "x", "--used"],
  ];
  for (const args of bad) assert.equal(parseRefundArgs(args).ok, false, args.join(" "));
  const parsed = parseRefundArgs([...base, "--used"]);
  assert.equal(parsed.ok && parsed.options.execute, false);
});

test("라이브 키는 --live 가 있어야 쓰고, 안내에 키와 전체 주소를 적지 않는다", () => {
  const values = {
    NEXT_PUBLIC_SUPABASE_URL: "https://abcdefghijklmnop.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "service-secret", TOSS_SECRET_KEY: "live_sk_secret",
  };
  const blocked = checkTarget(values, false);
  assert.equal(blocked.ok, false);
  const allowed = checkTarget(values, true);
  assert.ok(allowed.ok);
  assert.equal(allowed.summary, "대상: Supabase abcd****.supabase.co · 토스 live 키");
  for (const text of [JSON.stringify(blocked), allowed.summary]) assert.doesNotMatch(text, /secret|efghij/);
  assert.equal(checkTarget({ ...values, TOSS_SECRET_KEY: "test_sk_x" }, true).ok, false);
  // 포트원은 PORTONE_TEST 로 구분하고, 파일에 없는 토스 키는 비워 셸의 값을 쓰지 않는다.
  const portone = {
    ...values, TOSS_SECRET_KEY: undefined, PORTONE_STORE_ID: "store-x", PORTONE_CHANNEL_KEY: "channel-x",
    PORTONE_API_SECRET: "portone-secret", PORTONE_WEBHOOK_SECRET: "whsec_x",
  };
  assert.equal(checkTarget(portone, false).ok, false);
  const target = checkTarget(portone, true);
  assert.ok(target.ok && target.env.TOSS_SECRET_KEY === "" && !target.summary.includes("portone-secret"));
  assert.equal(checkTarget({ ...portone, PORTONE_TEST: "1" }, false).ok, true);
  assert.equal(checkTarget({ ...portone, TOSS_SECRET_KEY: "live_sk_x", PORTONE_API_SECRET: "" }, true).ok, false, "키가 일부면 토스로 넘어가지 않는다");
  assert.equal(checkTarget({ ...values, TOSS_SECRET_KEY: "test_sk_x" }, false).ok, true);
  assert.equal(checkTarget({ ...values, TOSS_SECRET_KEY: "sk_x" }, true).ok, false);
  assert.equal(checkTarget({ ...values, SUPABASE_SERVICE_ROLE_KEY: "" }, true).ok, false);
  assert.equal(maskHost("127.0.0.1:54321"), "127.0.0.1:54321");
});

test("--execute 가 없으면 계산만 하고 아무것도 바꾸지 않는다", async () => {
  const env = await paidEnv();
  env.advance(2);
  const before = snapshot(env);
  const full = await run(env, "--unused");
  assert.equal(full.code, 0);
  assert.match(full.text, /환불할 금액: ₩3,900 \(전액\)/);
  const partial = await run(env, "--used", "--end-pro");
  assert.equal(partial.code, 0);
  assert.match(partial.text, /이용 3일 \/ 기간 31일 · 이용분 ₩377/);
  assert.match(partial.text, /환불할 금액: ₩3,523 \(일부\)/);
  env.cancelRemote(ORDER, 100);
  const canceled = snapshot(env);
  assert.equal((await run(env, "--sync")).code, 0);
  assert.equal(snapshot(env), canceled);
  assert.notEqual(before, canceled);
  assert.equal(env.cancels.length, 0);
});

test("일부만 환불할 때는 Pro 를 어떻게 할지 정해야 하고, 전액이면 Pro 를 남길 수 없다", async () => {
  const env = await paidEnv();
  assert.equal((await run(env, "--used", "--execute")).code, 1);
  assert.equal((await run(env, "--unused", "--keep-pro", "--execute")).code, 1);
  assert.equal(env.cancels.length, 0);
});

test("미사용 전액 환불은 결제사에서 취소하고 Pro 를 끝내며, 다시 실행해도 한 번만 환불한다", async () => {
  const env = await paidEnv();
  env.advance(1);
  const first = await run(env, "--unused", "--execute");
  assert.equal(first.code, 0, first.text);
  assert.deepEqual(env.cancels, [{ amount: 3900, reason: "고객 요청 환불(미사용)", key: `refund_${ORDER}_3900_3900` }]);
  assert.equal(env.row().status, "expired");
  assert.equal(await env.openApp(), "free");
  const again = await run(env, "--unused", "--execute");
  assert.equal(again.code, 0, again.text);
  assert.equal(env.cancels.length, 1);
  assert.equal(env.payment().refundedAmount, 3900);
});

test("일부 환불은 고른 대로 Pro 를 남기거나 끝내고, 다시 실행해도 더 환불하지 않는다", async () => {
  for (const [flag, tier] of [["--keep-pro", "pro"], ["--end-pro", "free"]] as const) {
    const env = await paidEnv();
    env.advance(2);
    assert.equal((await run(env, "--used", flag, "--execute")).code, 0);
    assert.equal(await env.openApp(), tier);
    env.advance(1);
    assert.equal((await run(env, "--used", flag, "--execute")).code, 0);
    assert.equal(env.cancels.length, 1);
    assert.equal(env.payment().refundedAmount, 3523);
    assert.equal(await env.openApp(), tier);
  }
});

test("7일이 지나면 거절하고, 금액과 사유를 직접 적어야 환불한다", async () => {
  const env = await paidEnv();
  env.advance(7);
  assert.equal((await run(env, "--unused")).code, 0);
  env.advance(1);
  assert.equal((await run(env, "--unused", "--execute")).code, 1);
  assert.equal(env.cancels.length, 0);
  const manual = ["--used", "--amount", "1000", "--reason", "서비스 장애 보상", "--keep-pro", "--execute"];
  assert.equal((await run(env, ...manual)).code, 0);
  assert.equal(env.cancels[0].reason, "서비스 장애 보상");
  // 같은 명령을 실수로 다시 실행하면 이미 환불된 금액이 달라 멈춘다.
  assert.equal((await run(env, ...manual)).code, 1);
  assert.equal(env.cancels.length, 1);
  assert.equal((await run(env, ...manual, "--refunded", "1000")).code, 0);
  assert.equal(env.payment().refundedAmount, 2000);
  assert.equal((await run(env, "--used", "--amount", "1901", "--reason", "r", "--refunded", "2000", "--keep-pro", "--execute")).code, 1);
});

test("취소 응답을 못 받으면 조회로 확인하고, 처리되지 않았으면 같은 멱등키로 다시 한다", async () => {
  const done = await paidEnv();
  done.next.cancel = "lost";
  assert.equal((await run(done, "--unused", "--execute")).code, 0);
  assert.equal(done.payment().refundedAmount, 3900);

  const env = await paidEnv();
  env.next.cancel = "down";
  const waiting = await run(env, "--unused", "--execute");
  assert.equal(waiting.code, 1);
  assert.match(waiting.text, /아직 취소되지 않았어요/);
  assert.equal(await env.openApp(), "pro");
  assert.equal((await run(env, "--unused", "--execute")).code, 0);
  assert.equal(env.cancels[0].key, env.cancels[1].key);
  assert.equal(env.payment().refundedAmount, 3900);

  // 처리됐는데 조회까지 실패한 경우에도 다시 실행하면 두 번 환불하지 않는다.
  const blind = await paidEnv();
  blind.next.cancel = "lost";
  const cancel = blind.toss.cancelPayment;
  blind.toss.cancelPayment = async (request) => {
    blind.next.lookup = "down";
    return cancel(request);
  };
  assert.match((await run(blind, "--used", "--end-pro", "--execute")).text, /취소 결과를 확인하지 못했어요/);
  delete blind.next.lookup;
  assert.equal((await run(blind, "--used", "--end-pro", "--execute")).code, 0);
  assert.equal(blind.cancels.length, 1);
  assert.equal(blind.payment().refundedAmount, 3775);
  assert.equal(await blind.openApp(), "free");
});

test("결제사가 거절하면 아무것도 반영하지 않고 이유를 알려 준다", async () => {
  const env = await paidEnv();
  env.next.cancel = "NOT_CANCELABLE_PAYMENT";
  const result = await run(env, "--unused", "--execute");
  assert.equal(result.code, 1);
  assert.match(result.text, /NOT_CANCELABLE_PAYMENT/);
  assert.equal(env.row().status, "active");
  assert.equal(env.refunds.size, 0);
});

test("취소한 뒤 DB 반영이 끊겨도 --sync 로 나머지를 마저 반영한다", async () => {
  const env = await paidEnv();
  env.failOnce.add("recordRefunds");
  const broken = await run(env, "--used", "--end-pro", "--execute");
  assert.equal(broken.code, 1);
  assert.match(broken.text, /--sync --end-pro --execute/);
  assert.equal(env.refunds.size, 0);
  assert.equal((await run(env, "--sync", "--end-pro", "--execute")).code, 0);
  assert.equal(env.payment().refundedAmount, 3775);
  assert.equal(env.row().status, "expired");
  assert.equal(env.cancels.length, 1);
});

test("--sync 는 결제사에 취소를 요청하지 않고 대시보드에서 한 취소를 반영한다", async () => {
  const env = await paidEnv();
  assert.equal((await run(env, "--sync", "--execute")).code, 1, "취소 기록이 없으면 할 일이 없다");
  env.cancelRemote(ORDER);
  assert.equal((await run(env, "--sync", "--execute")).code, 0);
  assert.equal(env.cancels.length, 0);
  assert.equal(await env.openApp(), "free");
});

/** 실제 스크립트를 띄운다. 셸 환경 변수에는 쓰면 안 되는 값을 넣어 둔다. */
function script(args: string[]) {
  return new Promise<{ code: number | null; output: string }>((resolve) => {
    const child = spawn(process.execPath, ["--conditions", "react-server", "--import", "tsx", "scripts/refund.ts", ...args], {
      env: {
        ...process.env, NODE_OPTIONS: "", NEXT_PUBLIC_SUPABASE_URL: "https://wrong-project.invalid",
        SUPABASE_SERVICE_ROLE_KEY: "shell-key", TOSS_SECRET_KEY: "live_sk_shell",
      },
    });
    let output = "";
    for (const stream of [child.stdout, child.stderr]) stream.on("data", (chunk) => { output += chunk; });
    child.on("close", (code) => resolve({ code, output }));
  });
}

test("스크립트는 --env 파일의 값만 쓰고, 라이브 키는 --live 없이 거절한다", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "dayflow-refund-"));
  const requests: Array<{ url: string; key: string | undefined }> = [];
  // 없는 주문이라 결제사는 부르지 않는다.
  const server = createServer((req, res) => {
    requests.push({ url: req.url ?? "", key: req.headers.apikey as string | undefined });
    res.setHeader("Content-Type", "application/json").end("[]");
  });
  await new Promise<void>((resolve) => { server.listen(0, "127.0.0.1", resolve); });
  t.after(() => {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const write = (name: string, toss: string) => {
    const path = join(dir, name);
    writeFileSync(path, `NEXT_PUBLIC_SUPABASE_URL=${url}\nSUPABASE_SERVICE_ROLE_KEY=file-key\nTOSS_SECRET_KEY=${toss}\n`);
    return path;
  };

  const live = await script([ORDER, "--unused", "--env", write("live", "live_sk_file")]);
  assert.equal(live.code, 1);
  assert.match(live.output, /--live/);
  assert.equal(requests.length, 0);

  const missing = await script([ORDER, "--unused"]);
  assert.equal(missing.code, 1);
  assert.match(missing.output, /--env/);

  const ok = await script([ORDER, "--unused", "--env", write("test", "test_sk_file")]);
  assert.equal(ok.code, 1);
  assert.match(ok.output, /토스 test 키/);
  assert.match(ok.output, /우리 DB 에 없는 주문이에요/);
  assert.doesNotMatch(ok.output, /file-key|sk_file|shell/);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].key, "file-key");
  assert.match(requests[0].url, /billing_payments.*order_id=eq\.pro_order_0001/);
});
