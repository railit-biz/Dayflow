import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "@supabase/supabase-js";
import { createDataSourceController } from "@/data/source";
import type { Database } from "@/data/source/db.types";
import { createSupabaseSource } from "@/data/source/supabase";

type Failure = [stage: string, error: unknown];
const live = { mode: "live", userId: "user-a" } as const;
const noAuth = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };

function controllerWith(respond: (table: string, signal: AbortSignal) => Promise<Response>, failures: Failure[], timeout?: number) {
  const client = createClient<Database>("https://dayflow-test.invalid", "test-key", {
    auth: noAuth,
    global: {
      fetch: async (input, options) => {
        const request = new Request(input, options);
        return respond(new URL(request.url).pathname.split("/").pop()!, request.signal);
      },
    },
  });
  const controller = createDataSourceController(
    (userId, assertActive, signal) => createSupabaseSource(client, userId, assertActive, signal),
    timeout,
    (stage, error) => failures.push([stage, error]),
  );
  controller.configureDataSource(live);
  return controller;
}

test("여러 저장소가 함께 실패해도 시도마다 한 번만 보고한다", async () => {
  const failures: Failure[] = [];
  let down = true;
  const controller = controllerWith(async (table) =>
    down && (table === "notes" || table === "sticky_notes")
      ? Response.json({ message: "permission denied", code: "42501" }, { status: 403 })
      : Response.json([]), failures);

  const first = controller.retryDataSource();
  // 화면이 다시 그려져 같은 시도를 두 번 기다리는 경우
  assert.equal(controller.retryDataSource(), first);
  await assert.rejects(first);
  await assert.rejects(first);
  assert.equal(failures.length, 1);
  assert.equal(failures[0][0], "memos");
  assert.equal((failures[0][1] as { code: string }).code, "42501");

  await assert.rejects(controller.retryDataSource());
  assert.equal(failures.length, 2);
  down = false;
  await controller.retryDataSource();
  assert.equal(failures.length, 2);
});

test("계정 전환, 로그아웃, 화면 이탈로 취소된 로드는 보고하지 않는다", async () => {
  for (const cancel of [
    (c: ReturnType<typeof controllerWith>) => c.configureDataSource({ mode: "live", userId: "user-b" }),
    (c: ReturnType<typeof controllerWith>) => c.invalidateLiveSession(null),
    (c: ReturnType<typeof controllerWith>) => c.resetDataSource(),
  ]) {
    const failures: Failure[] = [];
    let started!: () => void;
    const reading = new Promise<void>((resolve) => { started = resolve; });
    const controller = controllerWith((_table, signal) => new Promise((_, reject) => {
      started();
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
    }), failures);
    const load = assert.rejects(controller.getReadyPromise(), /superseded/);
    await reading;
    cancel(controller);
    await load;
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(failures, []);
  }
});

test("시간 초과와 연결 실패는 단계를 구분해 보고한다", async () => {
  const failures: Failure[] = [];
  const stalled = controllerWith((_table, signal) => new Promise((_, reject) => {
    signal.addEventListener("abort", () => reject(signal.reason), { once: true });
  }), failures, 10);
  await assert.rejects(stalled.getReadyPromise(), /timed out/);

  const unavailable = createDataSourceController(
    () => { throw new Error("Supabase client is unavailable"); },
    undefined,
    (stage, error) => failures.push([stage, error]),
  );
  unavailable.configureDataSource(live);
  await assert.rejects(unavailable.getReadyPromise());
  assert.deepEqual(failures.map(([stage]) => stage), ["timeout", "connect"]);
});
