import assert from "node:assert/strict";
import test from "node:test";
import { setUserPlan } from "@/lib/payments/plan-sync";

const at = new Date("2026-12-15T10:00:00.123+09:00");

test.beforeEach(() => {
  Object.assign(process.env, {
    NEXT_PUBLIC_SUPABASE_URL: "https://db.invalid",
    SUPABASE_SERVICE_ROLE_KEY: "local-service-role",
  });
});

/** 조건부 UPDATE 가 바꾼 행과, 0행일 때 조회되는 프로필을 정한다. */
function database(t: test.TestContext, updated: unknown[], profiles: unknown[] = []) {
  const calls: Array<{ method: string; params: URLSearchParams; body: unknown }> = [];
  t.mock.method(globalThis, "fetch", async (input: string, init: RequestInit) => {
    const url = new URL(input);
    assert.equal(url.pathname, "/rest/v1/profiles");
    const method = String(init.method);
    calls.push({ method, params: url.searchParams, body: init.body ? JSON.parse(String(init.body)) : null });
    return Response.json(method === "PATCH" ? updated : profiles);
  });
  return calls;
}

test("플랜은 해당 사용자의 더 오래된 값만 한 번의 조건부 갱신으로 바꾼다", async (t) => {
  const calls = database(t, [{ id: "user-a" }]);
  assert.deepEqual(await setUserPlan("user-a", "pro", at), { ok: true });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].method, "PATCH");
  assert.equal(calls[0].params.get("id"), "eq.user-a");
  assert.equal(calls[0].params.get("or"), "(plan_updated_at.is.null,plan_updated_at.lte.2026-12-15T01:00:00.123Z)");
  assert.deepEqual(calls[0].body, { plan: "pro", plan_updated_at: "2026-12-15T01:00:00.123Z" });
});

test("갱신이 0행이면 더 늦은 플랜이 있는 경우와 없는 사용자를 구분한다", async (t) => {
  const calls = database(t, [], [{ id: "user-a" }]);
  assert.deepEqual(await setUserPlan("user-a", "free", at), { ok: false, reason: "stale" });
  assert.deepEqual(calls.map(({ method }) => method), ["PATCH", "GET"]);
  t.mock.restoreAll();
  database(t, []);
  assert.deepEqual(await setUserPlan("user-a", "free", at), { ok: false, reason: "no_user" });
});

test("DB 가 실패하면 갱신과 확인 조회 모두 다시 시도할 오류로 돌려준다", async (t) => {
  for (const failing of ["PATCH", "GET"]) {
    t.mock.method(globalThis, "fetch", async (_input: string, init: RequestInit) =>
      init.method === failing ? Response.json({ code: "db_error" }, { status: 400 }) : Response.json([]));
    assert.deepEqual(await setUserPlan("user-a", "pro", at), { ok: false, reason: "db_error" });
    t.mock.restoreAll();
  }
});

test("사용자나 서비스 역할 키가 없으면 DB 를 부르지 않는다", async (t) => {
  const calls = database(t, []);
  assert.deepEqual(await setUserPlan(null, "pro", at), { ok: false, reason: "no_user" });
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  assert.deepEqual(await setUserPlan("user-a", "pro", at), { ok: false, reason: "not_configured" });
  assert.equal(calls.length, 0);
});
