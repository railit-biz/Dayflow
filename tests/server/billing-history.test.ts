import assert from "node:assert/strict";
import test from "node:test";
import { PORTONE_KEYS } from "@/lib/billing/portone";
import { createClient } from "@supabase/supabase-js";
import { GET } from "../../app/api/billing/payments/route";
import type { Database } from "@/data/source/db.types";
import {
  decodeCursor, describePayment, encodeCursor, safeReceiptUrl, toPaymentItem,
  type PaymentItem, type PaymentPage, type PaymentRow,
} from "@/lib/billing/history";
import { createPaymentHistoryHandler } from "@/lib/billing/history-store";

const endpoint = "https://dayflow.invalid/api/billing/payments";
const receipt = "https://dashboard.tosspayments.com/receipt/redirection?transactionId=local&ref=PX";

type StoredPayment = PaymentRow & {
  user_id: string | null;
  payment_key: string | null;
  failure_code: string | null;
  failure_message: string | null;
};

function payment(orderId: string, patch: Partial<StoredPayment> = {}): StoredPayment {
  return {
    order_id: orderId, user_id: "user-a", billing: "month", amount: 3900, status: "done",
    approved_at: null, created_at: "2026-12-26T03:00:00.123456+00:00",
    refunded_amount: 0, refunded_at: null, receipt_url: null,
    payment_key: "secret-payment-key", failure_code: "SECRET_CODE", failure_message: "secret-message",
    ...patch,
  };
}

/** PostgREST 가 하는 필터·정렬·열 선택을 흉내 낸다. 모르는 조건이 오면 실패시킨다. */
function setup(rows: StoredPayment[], userId: string | null = "user-a") {
  const requests: URL[] = [];
  const admin = createClient<Database>("https://db.invalid", "local-service-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      async fetch(input) {
        const url = new URL(input instanceof Request ? input.url : input);
        requests.push(url);
        const params = url.searchParams;
        assert.equal(url.pathname, "/rest/v1/billing_payments");
        assert.deepEqual([...params.keys()].filter((key) => !["select", "user_id", "or", "order", "limit"].includes(key)), []);
        assert.equal(params.get("order"), "created_at.desc,order_id.desc");
        const owner = params.get("user_id")?.match(/^eq\.(.+)$/)?.[1];
        let found = rows.filter((row) => row.user_id === owner);
        const or = params.get("or");
        if (or) {
          const match = or.match(/^\(created_at\.lt\."([^"]+)",and\(created_at\.eq\."([^"]+)",order_id\.lt\."([^"]+)"\)\)$/);
          assert.ok(match, or);
          const [, before, same, order] = match;
          found = found.filter((row) => row.created_at < before || (row.created_at === same && row.order_id < order));
        }
        const key = (row: StoredPayment) => `${row.created_at} ${row.order_id}`;
        found.sort((a, b) => (key(a) < key(b) ? 1 : -1));
        const columns = params.get("select")!.split(",");
        return Response.json(found.slice(0, Number(params.get("limit")))
          .map((row) => Object.fromEntries(Object.entries(row).filter(([name]) => columns.includes(name)))));
      },
    },
  });
  const handler = createPaymentHistoryHandler({ getAdmin: () => admin, loadAccount: async () => userId ? { userId } : null });
  const get = (query = "") => handler(new Request(endpoint + query));
  const page = async (query = "") => {
    const res = await get(query);
    assert.equal(res.status, 200);
    return await res.json() as PaymentPage;
  };
  return { get, page, requests };
}

test("로그인한 사용자의 결제만 돌려주고 요청에 적힌 사용자 id 는 무시한다", async () => {
  const env = setup([
    payment("order-mine-01"),
    payment("order-other-1", { user_id: "user-b" }),
    payment("order-deleted", { user_id: null }),
  ]);
  for (const query of ["", "?user_id=user-b&userId=user-b"]) {
    assert.deepEqual((await env.page(query)).payments.map((item) => item.id), ["order-mine-01"]);
  }
  // 다른 사용자의 결제를 가리키는 커서를 보내도 내 결제만 나온다.
  const cursor = encodeCursor({ createdAt: "2026-12-26T03:00:00.123456+00:00", orderId: "order-other-1" });
  assert.deepEqual((await env.page(`?${new URLSearchParams({ cursor })}`)).payments.map((item) => item.id), ["order-mine-01"]);
  assert.ok(env.requests.every((url) => url.searchParams.get("user_id") === "eq.user-a"));
});

test("로그인하지 않았으면 401 이고 조회하지 않는다", async () => {
  const env = setup([payment("order-mine-01")], null);
  const res = await env.get();
  assert.equal(res.status, 401);
  assert.equal(res.headers.get("cache-control"), "no-store");
  assert.deepEqual(await res.json(), { error: "unauthorized" });
  assert.equal(env.requests.length, 0);
});

test("응답에 결제 키와 실패 원문을 담지 않고 캐시하지 않는다", async () => {
  const env = setup([
    payment("order-failed-1", { status: "failed" }),
    payment("order-done-001", { receipt_url: receipt }),
  ]);
  const res = await env.get();
  assert.equal(res.headers.get("cache-control"), "no-store");
  const body = await res.text();
  assert.doesNotMatch(body, /secret|user-a/i);
  assert.deepEqual(Object.keys((JSON.parse(body) as PaymentPage).payments[0]).sort(),
    ["amount", "at", "billing", "id", "receiptUrl", "refundedAmount", "refundedAt", "status"]);
  assert.doesNotMatch(env.requests[0].searchParams.get("select")!, /payment_key|failure|\*/);
});

test("같은 시각의 결제가 쪽 경계에 걸려도 빠지거나 겹치지 않는다", async () => {
  // 마이크로초만 다른 결제와 시각이 완전히 같은 결제를 섞는다.
  const rows = Array.from({ length: 45 }, (_, index) => payment(`order-${String(index).padStart(4, "0")}`, {
    created_at: `2026-12-26T03:00:00.12345${index < 5 ? 5 : index < 35 ? 6 : 7}+00:00`,
  }));
  const env = setup(rows);
  const sizes: number[] = [];
  const ids: string[] = [];
  let cursor: string | null = null;
  do {
    const page: PaymentPage = await env.page(cursor ? `?${new URLSearchParams({ cursor })}` : "");
    sizes.push(page.payments.length);
    ids.push(...page.payments.map((item) => item.id));
    cursor = page.nextCursor;
  } while (cursor);
  assert.deepEqual(sizes, [20, 20, 5]);
  assert.deepEqual(ids, rows.map((row) => row.order_id).reverse());

  const exact = await setup(rows.slice(0, 20)).page();
  assert.equal(exact.payments.length, 20);
  assert.equal(exact.nextCursor, null);
});

test("형식이 다른 커서는 조회하지 않고 400 으로 거절한다", async () => {
  const env = setup([payment("order-mine-01")]);
  const at = "2026-12-26T03:00:00.123456+00:00";
  assert.deepEqual(decodeCursor(`${at}~order-mine-01`), { createdAt: at, orderId: "order-mine-01" });
  for (const cursor of ["", "x", at, `${at}~short`, `${at}~order-mine-01~x`, `${at}~order-01",user_id.eq.b`, "2026-99-99T03:00:00Z~order-mine-01"]) {
    const res = await env.get(`?${new URLSearchParams({ cursor })}`);
    assert.equal(res.status, 400, cursor);
    assert.deepEqual(await res.json(), { error: "invalid_cursor" });
  }
  assert.equal(env.requests.length, 0);
});

test("설정되지 않은 환경과 일시적인 실패를 구분해 알린다", async (t) => {
  t.mock.method(console, "error", () => {});
  for (const name of ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", ...PORTONE_KEYS]) {
    delete process.env[name];
  }
  const closed = await GET(new Request(endpoint));
  assert.equal(closed.status, 501);
  assert.deepEqual(await closed.json(), { error: "not_configured" });

  const broken = createClient<Database>("https://db.invalid", "local-service-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: async () => Response.json({ message: "secret-detail" }, { status: 400 }) },
  });
  const failed = await createPaymentHistoryHandler({ getAdmin: () => broken, loadAccount: async () => ({ userId: "user-a" }) })(new Request(endpoint));
  assert.equal(failed.status, 503);
  assert.deepEqual(await failed.json(), { error: "billing_unavailable" });

  const unknown = await createPaymentHistoryHandler({ getAdmin: () => broken, loadAccount: async () => { throw new Error("offline"); } })(new Request(endpoint));
  assert.equal(unknown.status, 503);
  assert.deepEqual(await unknown.json(), { error: "plan_unavailable" });
});

test("상태와 환불을 한국 날짜와 함께 문구로 바꾼다", () => {
  const item: PaymentItem = {
    id: "order-0001", at: "2026-12-25T15:30:00Z", billing: "month", amount: 3900, status: "done",
    refundedAmount: 0, refundedAt: null, receiptUrl: null,
  };
  const paid = describePayment(item);
  assert.equal(paid.date, "2026년 12월 26일");
  assert.equal(paid.label, "결제 완료");
  assert.equal(paid.refund, null);
  assert.match(paid.receiptLabel, /2026년 12월 26일 ₩3,900 결제 영수증/);
  assert.equal(describePayment({ ...item, status: "pending" }).label, "확인 중");
  assert.deepEqual([describePayment({ ...item, status: "failed" }).label, describePayment({ ...item, status: "failed" }).tone], ["결제 실패", "alert"]);

  const partial = describePayment({ ...item, refundedAmount: 1000, refundedAt: "2026-12-31T15:00:00Z" });
  assert.equal(partial.label, "부분 환불");
  assert.equal(partial.refund, "2027년 1월 1일에 ₩1,000 환불했어요");
  const full = describePayment({ ...item, refundedAmount: 3900, refundedAt: null });
  assert.equal(full.label, "전액 환불");
  assert.equal(full.refund, "₩3,900 환불했어요");

  // 승인 시각이 있으면 그 시각을, 모르는 상태면 확인 중으로 보여 준다.
  assert.equal(toPaymentItem(payment("order-0002", { approved_at: "2026-12-27T00:00:00+00:00" })).at, "2026-12-27T00:00:00+00:00");
  assert.equal(toPaymentItem(payment("order-0003", { status: "unexpected" })).status, "pending");
});

test("영수증은 결제사의 https 주소일 때만 내보낸다", () => {
  assert.equal(safeReceiptUrl(receipt), receipt);
  for (const url of [
    null, "", "영수증", "javascript:alert(1)", "/receipt",
    "http://dashboard.tosspayments.com/receipt",
    "https://tosspayments.com.evil.invalid/receipt",
    "https://eviltosspayments.com/receipt",
    "https://dashboard.tosspayments.com@evil.invalid/receipt",
    "https://user:pass@dashboard.tosspayments.com/receipt",
    "https://dashboard.tosspayments.com:8443/receipt",
  ]) assert.equal(safeReceiptUrl(url), null, String(url));
  assert.equal(toPaymentItem(payment("order-0004", { receipt_url: "https://evil.invalid" })).receiptUrl, null);
});
