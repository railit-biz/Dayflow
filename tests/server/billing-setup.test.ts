import assert from "node:assert/strict";
import test from "node:test";
import { billingSetupProblem } from "@/lib/billing/setup";

const live = { NEXT_PUBLIC_TOSS_CLIENT_KEY: "live_ck_x", TOSS_SECRET_KEY: "live_sk_x", CRON_SECRET: "cron" };
const sandbox = { NEXT_PUBLIC_TOSS_CLIENT_KEY: "test_ck_x", TOSS_SECRET_KEY: "test_sk_x" };

test("운영은 라이브 키와 청구 작업 비밀값이 모두 있어야 카드를 등록할 수 있다", () => {
  assert.equal(billingSetupProblem(live, true), null);
  assert.match(billingSetupProblem({ ...live, CRON_SECRET: "" }, true) ?? "", /CRON_SECRET/);
  assert.match(billingSetupProblem({ ...live, NEXT_PUBLIC_TOSS_CLIENT_KEY: undefined }, true) ?? "", /토스 키가 없/);
  assert.match(billingSetupProblem({ ...sandbox, CRON_SECRET: "cron" }, true) ?? "", /테스트 키/);
});

test("개발은 테스트 키만 받고 청구 작업 비밀값은 없어도 된다", () => {
  assert.equal(billingSetupProblem(sandbox, false), null);
  assert.match(billingSetupProblem(live, false) ?? "", /라이브 키/);
});

test("두 키의 종류가 다르면 막고, 까닭에 키 값을 적지 않는다", () => {
  const problem = billingSetupProblem({ ...live, NEXT_PUBLIC_TOSS_CLIENT_KEY: "test_ck_secret" }, true) ?? "";
  assert.match(problem, /종류/);
  assert.doesNotMatch(problem, /_ck_|_sk_/);
});
