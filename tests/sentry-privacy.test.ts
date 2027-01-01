import assert from "node:assert/strict";
import { before, beforeEach, test } from "node:test";
import * as Sentry from "@sentry/nextjs";
import { reportDataLoadFailure } from "@/lib/report-data-load";

type Sent = Record<string, unknown> & {
  request?: { url?: string; headers?: Record<string, string> };
  user?: Record<string, unknown>;
  tags?: Record<string, string>;
  fingerprint?: string[];
  breadcrumbs?: { category?: string; message?: string; data?: Record<string, unknown> }[];
  exception?: { values: { type: string; value: string; stacktrace?: { frames: ({ filename?: string } & Record<string, unknown>)[] } }[] };
  spans?: { description?: string; data: Record<string, unknown> }[];
};
const sent: Sent[] = [];

// 실제 설정 파일로 초기화하고 전송만 가로챈다.
function intercept() {
  const client = Sentry.getClient();
  assert.ok(client);
  Object.assign(client, {
    _transport: {
      send: async ([, items]: [unknown, [{ type: string }, Sent][]]) => {
        for (const [header, body] of items) {
          if (header.type !== "event" && header.type !== "transaction") continue;
          // Node SDK 가 스택 옆에 붙이는 소스 코드 줄. 이 테스트의 코드가 섞이지 않게 뺀다.
          for (const { stacktrace } of body.exception?.values ?? []) {
            stacktrace?.frames.forEach((frame) => {
              for (const key of ["pre_context", "context_line", "post_context"]) delete frame[key];
            });
          }
          sent.push(body);
        }
        return {};
      },
      flush: async () => true,
    },
  });
}

before(async () => {
  process.env.NEXT_PUBLIC_SENTRY_DSN = "https://key@sentry.invalid/1";
  await import("../sentry.server.config");
  intercept();
});

beforeEach(() => {
  sent.length = 0;
  Sentry.getIsolationScope().clear();
});

const SECRETS = /user@example|hunter22|SECRET|token_hash|code=abc|비밀 메모|스타벅스/;

test("서버 오류에 요청 본문, 쿠키, 주소 쿼리가 실리지 않는다", async () => {
  Sentry.getIsolationScope().setSDKProcessingMetadata({
    normalizedRequest: { data: '["user@example.invalid","hunter22"]', query_string: "code=abc", url: "https://dayflow.invalid/auth/callback?code=abc" },
  });
  Sentry.setUser({ id: "user-a", email: "user@example.invalid" });
  Sentry.captureRequestError(new Error("user@example.invalid 처리 실패"), {
    path: "/auth/callback?code=abc",
    method: "POST",
    headers: { cookie: "sb-ref-auth-token=SECRET", authorization: "Bearer SECRET", referer: "https://dayflow.invalid/x?token_hash=1", "user-agent": "UA" },
  }, { routerKind: "App Router", routePath: "/auth/callback", routeType: "route" });
  await Sentry.flush();

  assert.equal(sent.length, 1);
  assert.doesNotMatch(JSON.stringify(sent), SECRETS);
  assert.equal(sent[0].request?.url, "https://dayflow.invalid/auth/callback");
  assert.deepEqual(sent[0].request?.headers, { "user-agent": "UA" });
  assert.deepEqual(sent[0].user, { id: "user-a" });
});

test("Error 가 아닌 Supabase 오류의 details 와 hint 를 보내지 않는다", async () => {
  Sentry.captureException({ message: "duplicate key", details: "Key (title)=(비밀 메모)", hint: "스타벅스", code: "23505" });
  await Sentry.flush();
  assert.doesNotMatch(JSON.stringify(sent), SECRETS);
  assert.match(JSON.stringify(sent), /23505/);
});

test("직전 동작 기록에서 화면 라벨과 콘솔 인자를 뺀다", async () => {
  Sentry.addBreadcrumb({ category: "ui.click", message: 'li > button.del[aria-label=""비밀 메모" 삭제"][type="button"] > svg' });
  Sentry.addBreadcrumb({ category: "console", message: "[login] 실패 user@example.invalid", data: { arguments: ["[login] 실패", { email: "user@example.invalid" }] } });
  Sentry.addBreadcrumb({ category: "navigation", data: { from: "/auth/callback?code=abc", to: "/dashboard#비밀 메모" } });
  Sentry.captureException(new Error("boom"));
  await Sentry.flush();
  assert.doesNotMatch(JSON.stringify(sent), SECRETS);
  const crumbs = sent[0].breadcrumbs ?? [];
  assert.equal(crumbs[0].message, "li > button.del > svg");
  assert.equal(crumbs[1].message, "[login] 실패");
  assert.equal(crumbs[2].data?.from, "/auth/callback");
});

test("성능 기록에도 주소 쿼리와 화면 라벨이 실리지 않는다", async () => {
  const client = Sentry.getClient();
  assert.ok(client);
  client.getOptions().tracesSampleRate = 1;
  Sentry.startSpan({ name: "GET /auth/callback", attributes: { "url.full": "https://dayflow.invalid/auth/callback?code=abc", "url.query": "code=abc" } }, () => {
    Sentry.startSpan({ name: 'button[aria-label="비밀 메모 삭제"]', attributes: { "http.url": "https://db.invalid/rest/v1/notes?token_hash=1" } }, () => undefined);
  });
  await Sentry.flush();
  assert.equal(sent.length, 1);
  assert.doesNotMatch(JSON.stringify(sent), SECRETS);
  assert.equal(sent[0].spans?.[0].data["http.url"], "https://db.invalid/rest/v1/notes");
});

test("데이터 로드 실패는 단계와 코드만으로 구분되는 이벤트가 된다", async () => {
  reportDataLoadFailure("memos", { message: "비밀 메모", details: "스타벅스", hint: "SECRET", code: "42501" });
  reportDataLoadFailure("events", { message: "TypeError: Failed to fetch", details: "스타벅스", hint: "", code: "" });
  const original = new TypeError("비밀 메모\nuser@example.invalid");
  reportDataLoadFailure("transactions", original);
  reportDataLoadFailure("connect", "스타벅스");
  await Sentry.flush();

  // SDK 가 소스 파일을 읽는 동안 전송 순서가 바뀔 수 있다.
  const order = ["memos", "events", "transactions", "connect"];
  const stage = (event: Sent) => order.indexOf(event.tags?.["data_load.stage"] ?? "");
  sent.sort((a, b) => stage(a) - stage(b));
  assert.doesNotMatch(JSON.stringify(sent), SECRETS);
  assert.deepEqual(sent.map(({ tags }) => [tags?.["data_load.stage"], tags?.["data_load.code"]]), [
    ["memos", "42501"], ["events", "network"], ["transactions", "TypeError"], ["connect", "unknown"],
  ]);
  assert.equal(new Set(sent.map(({ fingerprint }) => fingerprint?.join())).size, 4);
  for (const event of sent) assert.equal(event.exception?.values[0].type, "DashboardLoadError");
  // 원래 Error 가 있으면 그 스택을 따라갈 수 있다.
  assert.match(sent[2].exception?.values[0].stacktrace?.frames.at(-1)?.filename ?? "", /sentry-privacy\.test/);
});

test("브라우저와 edge 설정도 같은 규칙을 쓴다", async () => {
  for (const load of [() => import("../sentry.edge.config"), () => import("../instrumentation-client")]) {
    sent.length = 0;
    await load();
    intercept();
    Sentry.setUser({ id: "user-a", email: "user@example.invalid" });
    Sentry.addBreadcrumb({ category: "ui.click", message: 'button[title="스타벅스"]' });
    Sentry.captureException(new Error("boom"));
    await Sentry.flush();
    assert.equal(sent.length, 1);
    assert.doesNotMatch(JSON.stringify(sent), SECRETS);
  }
});

test("토스 주소에 든 빌링키와 결제 키를 보내지 않는다", () => {
  const options = Sentry.getClient()?.getOptions();
  const url = "https://api.tosspayments.com/v1/billing/secret-billing-key";
  const crumb = options?.beforeBreadcrumb?.({ category: "http", data: { url } });
  assert.equal(crumb?.data?.url, "https://api.tosspayments.com/v1/billing/[키]");
  const payments = options?.beforeBreadcrumb?.({ message: "GET https://api.tosspayments.com/v1/payments/secret-key/cancel" });
  assert.equal(payments?.message, "GET https://api.tosspayments.com/v1/payments/[키]/cancel");
  const issue = "https://api.tosspayments.com/v1/billing/authorizations/issue";
  assert.equal(options?.beforeBreadcrumb?.({ data: { url: issue } })?.data?.url, issue);
});

test("포트원 주소에 든 빌링키와 주문번호를 보내지 않는다", () => {
  const options = Sentry.getClient()?.getOptions();
  const clean = (url: string) => options?.beforeBreadcrumb?.({ category: "http", data: { url } })?.data?.url;
  const api = "https://api.portone.io";
  assert.equal(clean(`${api}/billing-keys/secret-key?storeId=store-1`), `${api}/billing-keys/[키]`);
  assert.equal(clean(`${api}/payments/pro_order_0001/billing-key`), `${api}/payments/[키]/billing-key`);
  assert.equal(clean("/billing-keys/secret-key"), "/billing-keys/[키]");
  assert.equal(clean("/payments/pro_order_0001"), "/payments/[키]");
  assert.equal(clean("https://app.test/api/billing/payments"), "https://app.test/api/billing/payments");
  const span = options?.beforeSendSpan as unknown as (span: { description: string; data: Record<string, unknown> }) => { description: string; data: Record<string, unknown> };
  const seen = span({ description: `DELETE ${api}/billing-keys/secret-key`, data: { "url.full": `${api}/billing-keys/secret-key` } });
  assert.deepEqual([seen.description, seen.data["url.full"]], [`DELETE ${api}/billing-keys/[키]`, `${api}/billing-keys/[키]`]);
});
