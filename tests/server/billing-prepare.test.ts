import assert from "node:assert/strict";
import test from "node:test";
import { PORTONE_KEYS } from "@/lib/billing/portone";
import { POST } from "../../app/api/billing/prepare/route";

const origin = "https://dayflow.invalid";
const request = (body: string, headers: HeadersInit = { "content-type": "application/json; charset=utf-8", origin }) =>
  new Request(`${origin}/api/billing/prepare`, { method: "POST", body, headers });

test.beforeEach((t) => {
  for (const key of ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", ...PORTONE_KEYS]) delete process.env[key];
  (t as test.TestContext).mock.method(globalThis, "fetch", async () => assert.fail("외부 요청을 보내지 않아야 한다"));
});

test("다른 사이트의 요청과 잘못된 결제 주기는 계정을 조회하기 전에 거절한다", async () => {
  const valid = JSON.stringify({ billing: "month" });
  assert.equal((await POST(request(valid, { "content-type": "application/json", origin: "https://another.invalid" }))).status, 403);
  assert.equal((await POST(request(valid, { "content-type": "text/plain" }))).status, 415);
  for (const body of ["", "not JSON", "null", '[{"billing":"year"}]', "{}", '{"billing":"week"}']) {
    const res = await POST(request(body));
    assert.equal(res.status, 400);
    assert.deepEqual(await res.json(), { error: "invalid_billing" });
  }
});

test("결제 설정이 없으면 인증을 확인하기 전에 준비 중으로 응답한다", async () => {
  const res = await POST(request(JSON.stringify({ billing: "year" })));
  assert.equal(res.status, 501);
  assert.deepEqual(await res.json(), { error: "not_configured" });
});
