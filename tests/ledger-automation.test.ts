import test from "node:test";
import assert from "node:assert/strict";
import { SUB_CATEGORY_OPTIONS } from "@/data/subscriptions";
import { categoryKey, detectPayments, partyName, subscriptionCategory, withRo } from "@/lib/ledger-automation";
import { applyPrevious, editImportLabel, reviewStatement } from "@/lib/transaction-import";
import type { Subscription, Txn } from "@/types";

const rows: Txn[] = ["2025-12-31", "2026-01-31", "2026-02-28"].map((date, id) => ({
  id, date, type: "out", label: "테스트 영상", cat: "구독", amount: -12300,
}));
const date = "2026-03-03";
const detect = (items: Txn[]) => detectPayments(items, date, [], []);

test("연말과 2월 말일을 넘긴 결제는 다음 달 말일로 추천한다", () => {
  const [candidate] = detect(rows);
  assert.equal(candidate.day, 31);
  assert.equal(candidate.nextMonth, "2026-03-01");
  assert.equal(candidate.amount, 12300);
  assert.equal(detectPayments(rows, "2026-02-28", [], [])[0].nextMonth, "2026-03-01");
  assert.equal(detectPayments(rows, "2026-04-01", [], []).length, 0);
});

test("누락·금액 변동·복수 결제·다른 상대·기존 등록은 추천하지 않는다", () => {
  for (const change of [{ date: "2025-11-30" }, { date: "2025-12-20" }, { amount: -1 },
    { counterparty: "가나다" }, { cat: "이체" }, { type: "in" as const }]) {
    assert.deepEqual(detect([{ ...rows[0], ...change }, ...rows.slice(1)]), []);
  }
  assert.deepEqual(detect([...rows, rows[1]]), []);
  assert.deepEqual(detectPayments(rows, date, [], [
    { id: 1, name: "테스트 영상", cat: "기타", price: 12300, cycle: "월", status: "active" },
  ]), []);
  assert.deepEqual(detectPayments(rows, date, [
    { id: "x", label: "테스트 영상", kind: "out", category: "구독", amount: 12300, billing_day: 31, next_month: date },
  ], []), []);
});

test("저장 규칙은 입출금을 구분하고 이체 선택과 수동 분류를 보존한다", () => {
  assert.equal(partyName("홍*동"), "");
  assert.equal(categoryKey("out", "  A   B "), "out:a b");
  const statement = [
    "No.|거래일시|적요|기재내용|찾으신금액|맡기신금액|거래후 잔액|취급기관",
    "1|2026.02.12 11:14|모바일|농협가나다|850|0|0|지점",
    "2|2026.02.12 08:08|카드|테스트 영상|3,500|0|850|지점",
  ].join("\n");
  const history = [{ ...rows[0], label: "월세", cat: "주거", counterparty: "가나다" }];
  const [transfer, card] = reviewStatement(statement, history, new Map([
    ["out:가나다", "교통"], ["in:가나다", "월급"], ["out:테스트 영상", "쇼핑"],
  ])).rows;
  assert.equal(transfer.selected, false);
  assert.equal(transfer.txn.cat, "교통");
  assert.equal(applyPrevious(transfer).txn.cat, "교통");
  assert.equal(editImportLabel(transfer, "커피").txn.cat, "교통");
  assert.equal(card.txn.cat, "쇼핑");
  assert.equal(applyPrevious({ ...transfer, categoryPicked: true, ruleApplied: false,
    txn: { ...transfer.txn, cat: "식비" } }).txn.cat, "식비");
});

test("한글과 영문처럼 이름만 다르게 등록한 구독은 후보에서 뺀다", () => {
  const found = (label: string, name: string, price: number, extra: Partial<Subscription> = {}) =>
    detectPayments(rows.map((row) => ({ ...row, label })), date, [], [
      { id: 1, name, price, cat: "기타", cycle: "월", status: "active", ...extra },
    ]).length;
  // 표기만 다르면 요금이 바뀌었어도 같은 구독이다.
  assert.equal(found("넷플릭스", "Netflix", 12300), 0);
  assert.equal(found("스포티파이", "Spotify", 13900), 0);
  assert.equal(found("슬랙", "Slack", 9000), 0);
  assert.equal(found("캔바", "Canva", 9000), 0);
  assert.equal(found("네이버플러스 멤버십", "Naver Plus 멤버십", 9000), 0);
  assert.equal(found("디즈니플러스", "Disney+", 9900, { status: "paused" }), 0);
  // 이름이 일부만 겹치면 금액까지 같아야 같은 구독으로 본다.
  assert.equal(found("NETFLIX.COM", "넷플릭스", 12300), 0);
  assert.equal(found("쿠팡", "쿠팡 와우", 12300), 0);
  assert.equal(found("쿠팡", "쿠팡 와우", 7890), 1);
  assert.equal(found("유튜브 뮤직", "YouTube Premium", 12300), 1);
  assert.equal(found("쿠팡", "쿠팡 와우", 12300, { cycle: "년", next: "03.01" }), 1);
  // 금액이 같아도 이름이 다르거나 너무 짧으면 숨기지 않는다.
  assert.equal(found("멜론", "Netflix", 12300), 1);
  assert.equal(found("KTX 정기권", "KT", 12300), 1);
});

test("같은 거래를 다른 표기로 등록한 반복 거래도 후보에서 뺀다", () => {
  const rule = { id: "x", kind: "out" as const, category: "구독", amount: 12300, billing_day: 31, next_month: date };
  const named = rows.map((row) => ({ ...row, label: "넷플릭스" }));
  assert.equal(detectPayments(named, date, [{ ...rule, label: "netflix" }], []).length, 0);
  assert.equal(detectPayments(named, date, [{ ...rule, kind: "budget", label: "netflix" }], []).length, 1);
});

test("후보를 구독으로 등록할 때 이름과 거래 분류로 구독 분류를 고른다", () => {
  for (const [label, cat, expected] of [
    ["넷플릭스", "구독", "엔터테인먼트"], ["YouTube Music", "구독", "음악"], ["ChatGPT Plus", "구독", "업무 도구"],
    ["쿠팡플레이", "구독", "엔터테인먼트"], ["쿠팡 와우", "구독", "쇼핑"], ["네이버플러스 멤버십", "구독", "쇼핑"], ["캔바", "구독", "업무 도구"], ["iCloud+", "구독", "클라우드"],
    ["밀리의 서재", "구독", "독서"], ["동네 헬스장", "기타", "건강"], ["테스트", "여가", "엔터테인먼트"],
    ["동네서점", "도서", "독서"], ["오피스텔 관리비", "주거", "기타"], ["테스트", "구독", "기타"],
  ]) {
    assert.equal(subscriptionCategory(label, cat), expected, label);
    assert.ok(SUB_CATEGORY_OPTIONS.some((option) => option.id === expected));
  }
});

test("분류 이름의 받침에 맞춰 조사를 붙인다", () => {
  assert.deepEqual(["쇼핑", "식비", "월급", "생활", "Pet"].map(withRo),
    ["쇼핑으로", "식비로", "월급으로", "생활로", "Pet(으)로"]);
});
