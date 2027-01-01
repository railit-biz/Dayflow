import { render } from "./support/render";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h } from "react";
import { isShareToken, memoShareUrl, sharedMemoDate } from "@/lib/memo-share";
import { loadSharedMemo } from "@/lib/shared-memo";
import { sentryPrivacy } from "@/lib/sentry-privacy";
import { SharedMemoMissing, SharedMemoPage } from "@/screens/shared-memo/SharedMemoPage";

const token = "0123456789abcdef0123456789abcdef";

test("공유 주소는 DB 가 만드는 모양만 받는다", () => {
  assert.ok(isShareToken(token));
  for (const wrong of ["", token.slice(1), `${token}0`, token.toUpperCase(), `${token}\n`, "../dashboard"]) assert.ok(!isShareToken(wrong));
  assert.equal(memoShareUrl("https://dayflow.invalid", token), `https://dayflow.invalid/m/${token}`);
});

test("마지막 수정일은 한국 시간으로 적는다", () => {
  assert.match(sharedMemoDate("2026-12-31T15:05:00Z"), /^2027년 1월 1일 00:05$/);
});

test("공유 메모는 공개 키로 읽고, 없는 주소와 조회 실패를 구분한다", async (t) => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://dayflow-test.invalid";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";
  let reply = Response.json([{ title: null, body: "<p>본문</p>", updated_at: "2027-01-01T00:00:00Z" }]);
  const requests: Request[] = [];
  t.mock.method(globalThis, "fetch", async (input: string | URL | Request, init?: RequestInit) => {
    requests.push(new Request(input, init));
    return reply;
  });
  assert.deepEqual(await loadSharedMemo(token), { title: "", body: "<p>본문</p>", updatedAt: "2027-01-01T00:00:00Z" });
  assert.equal(new URL(requests[0].url).pathname, "/rest/v1/rpc/get_shared_note");
  assert.equal(requests[0].headers.get("apikey"), "anon");
  assert.equal(await loadSharedMemo("easy"), null);
  assert.equal(requests.length, 1);
  reply = Response.json([]);
  assert.equal(await loadSharedMemo(token), null);
  reply = Response.json({ code: "42883", message: "no function" }, { status: 404 });
  await assert.rejects(loadSharedMemo(token), /42883/);
});

test("제목 없는 메모와 닫힌 링크를 알린다", () => {
  const view = render(h(SharedMemoPage, { memo: { title: " ", body: "", updatedAt: "2027-01-01T00:00:00Z" } }));
  view.get("heading", "제목 없음");
  assert.equal(view.all("textbox").length, 0);
  assert.ok(render(h(SharedMemoMissing)).text.includes("열 수 없는 링크예요"));
});

test("오류 기록에 공유 주소를 남기지 않는다", () => {
  const span = { description: `GET /m/${token}`, data: { url: `https://dayflow.invalid/m/${token}` } };
  const cleaned = JSON.stringify(sentryPrivacy.beforeSendSpan(span as unknown as Parameters<typeof sentryPrivacy.beforeSendSpan>[0]));
  assert.ok(!cleaned.includes(token));
});
