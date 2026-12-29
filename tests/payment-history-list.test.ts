// 결제 내역의 상태별 모양. PC 설정과 모바일 프로필이 같은 컴포넌트를 쓴다.
import { render } from "./support/render";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h } from "react";
import { PaymentHistoryList, type PaymentHistoryListProps } from "@/components/billing/PaymentHistoryList";
import type { PaymentItem } from "@/lib/billing/history";

const noop = () => {};
const item: PaymentItem = {
  id: "order-1", at: "2026-12-20T03:00:00.000Z", billing: "month", amount: 3900, status: "done",
  refundedAmount: 0, refundedAt: null, receiptUrl: "https://dashboard.tosspayments.com/receipt/1",
};
const list = (patch: Partial<PaymentHistoryListProps>) => render(h(PaymentHistoryList, {
  status: "ready", items: [], hasMore: false, loadingMore: false, moreFailed: false, busy: false, retry: noop, loadMore: noop, ...patch,
}));

test("불러오는 중, 실패, 빈 내역을 구분한다", () => {
  assert.equal(list({ status: "loading" }).get("status").text, "결제 내역을 불러오고 있어요…");
  const failed = list({ status: "error" });
  assert.equal(failed.get("alert").text, "결제 내역을 불러오지 못했어요.");
  failed.get("button", "다시 시도");
  assert.match(list({}).text, /아직 결제 내역이 없어요/);
});

test("결제 한 건의 금액과 영수증을 보여 주고 제목 단계를 고를 수 있다", () => {
  const view = list({ items: [item], heading: "h2", layout: "card" });
  view.get("region", "결제 내역");
  assert.equal(view.get("heading", "결제 내역").tag, "h2");
  assert.match(view.get("listitem").text, /결제 완료.*₩3,900/);
  view.get("link", /결제 영수증, 새 창$/);
  assert.equal(list({ items: [item] }).get("heading", "결제 내역").tag, "h3");
});

test("더 보기는 불러오는 중과 실패를 버튼과 글로 알린다", () => {
  const more = (patch: Partial<PaymentHistoryListProps>) => list({ items: [item], hasMore: true, ...patch });
  more({}).get("button", "더 보기");
  assert.notEqual(more({ busy: true, loadingMore: true }).get("button", "불러오는 중…").attrs.disabled, undefined);
  const failed = more({ moreFailed: true });
  failed.get("button", "다시 시도");
  assert.equal(failed.get("alert").text, "결제 내역을 더 불러오지 못했어요.");
});
