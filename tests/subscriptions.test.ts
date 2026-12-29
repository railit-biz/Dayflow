import assert from "node:assert/strict";
import test from "node:test";
import {
  SUB_CATEGORY_OPTIONS,
  SUBSCRIPTION_SEEDS,
  daysUntilBilling,
  formatBillingRule,
  monthlyCost,
  monthlyTotal,
  nextBillingDate,
  subscriptionColor,
  monthlyByCategory,
  subscriptionInk,
} from "@/data/subscriptions";
import { computeHomeBudget } from "@/lib/home-budget";
import { toDomain, toRow } from "@/data/source/mappers/subscriptions";
import { billingAnchor, billingDayLimit } from "@/lib/subscription-billing";
import { toLocalYmd } from "@/lib/date";

test("monthly billing includes today and skips months without the selected day", () => {
  const monthly = { cycle: "월", day: 31 } as const;
  const sameDay = new Date(2026, 0, 31, 22, 30);
  assert.equal(daysUntilBilling(monthly, sameDay), 0);
  assert.deepEqual(nextBillingDate(monthly, sameDay), new Date(2026, 0, 31));

  const february = new Date(2026, 1, 28);
  const next = nextBillingDate(monthly, february);
  assert.ok(next);
  assert.equal(toLocalYmd(next), "2026-03-31");
  assert.equal(daysUntilBilling(monthly, february), 31);
  assert.equal(billingAnchor(monthly), "2000-01-31");

  assert.equal(daysUntilBilling({ cycle: "월", day: 30 }, new Date(2026, 11, 31)), 30);
});

test("annual billing uses the selected month and clamps leap day in non-leap years", () => {
  const annual = { cycle: "년", day: 29, next: "02.29" } as const;
  const nonLeapDay = new Date(2027, 1, 28, 14);
  assert.equal(daysUntilBilling(annual, nonLeapDay), 0);
  const nonLeapDate = nextBillingDate(annual, nonLeapDay);
  assert.ok(nonLeapDate);
  assert.equal(toLocalYmd(nonLeapDate), "2027-02-28");

  const after = new Date(2027, 2, 1);
  const leapDate = nextBillingDate(annual, after);
  assert.ok(leapDate);
  assert.equal(toLocalYmd(leapDate), "2028-02-29");
});

test("legacy billing labels can supply a day, while an explicit day takes precedence", () => {
  const today = new Date(2026, 11, 15);
  const legacy = { cycle: "년", next: "12.16" } as const;
  assert.equal(daysUntilBilling(legacy, today), 1);
  assert.equal(billingAnchor(legacy), "2000-12-16");
  assert.equal(formatBillingRule(legacy), "매년 12월 16일");
  assert.equal(daysUntilBilling({ ...legacy, day: 17 }, today), 2);
  assert.equal(daysUntilBilling({ cycle: "월", next: "3.16" }, today), 1);
});

test("an incomplete or invalid billing rule does not produce a date", () => {
  const today = new Date(2026, 11, 15);
  assert.equal(daysUntilBilling({ cycle: "월" }, today), null);
  assert.equal(daysUntilBilling({ cycle: "월", day: 32 }, today), null);
  assert.equal(daysUntilBilling({ cycle: "년", day: 15 }, today), null);
  assert.equal(daysUntilBilling({ cycle: "년", next: "13.15" }, today), null);
  assert.equal(daysUntilBilling({ cycle: "년", next: "12.00" }, today), null);
  assert.equal(nextBillingDate({ cycle: "월", day: 15 }, new Date(NaN)), null);
});

test("금액을 수정해도 윤일 기준일을 유지하고 기존 28일은 추정하지 않는다", () => {
  const ctx = { userId: "user" };
  const row = toRow({ name: "연간", cycle: "년", next: "02.29", day: 29 }, ctx);
  assert.equal(row.next_billing_at, "2000-02-29");
  const saved = {
    id: "test", active: true, created_at: "2027-01-01", category_id: null, account_id: null, ...row,
  };
  const restored = toDomain(saved);
  assert.equal(restored.next, "02.29");
  assert.equal(toRow({ ...restored, price: 7000 }, ctx).next_billing_at, "2000-02-29");
  assert.equal(toRow({ ...restored, cycle: "월" }, ctx).next_billing_at, "2000-01-29");
  assert.equal(toDomain({ ...saved, next_billing_at: "2027-02-28" }).next, "02.28");
  assert.equal(toDomain({ ...saved, next_billing_at: "2028-02-29" }).next, "02.29");
  for (const year of [2027, 2028, 2100, 2400]) {
    const day = year === 2028 || year === 2400 ? 29 : 28;
    assert.deepEqual(nextBillingDate(restored, new Date(year, 0, 1)), new Date(year, 1, day));
  }
});

test("연간은 윤년의 유효한 날짜만 선택하고 월간은 언제나 31일까지 허용한다", () => {
  for (let month = 1; month <= 12; month++) {
    assert.equal(billingDayLimit("월", month), 31);
    const last = new Date(2028, month, 0).getDate();
    assert.equal(billingDayLimit("년", month), last);
    for (let day = 1; day <= last; day++) {
      const date = billingAnchor({ cycle: "년", next: String(month), day });
      assert.equal(date, toLocalYmd(new Date(2000, month - 1, day)));
    }
    assert.throws(() => billingAnchor({ cycle: "년", next: String(month), day: last + 1 }));
  }
});

test("결제 알림에는 오늘부터 3일 이내의 활성 구독만 날짜순으로 표시한다", async () => {
  const { billingReminders } = await import("@/lib/subscription-billing");
  const rows = [2, 31, 1, 3, 4].map((day) => ({
    id: day, day, cycle: "월" as const, name: "음악", cat: "구독", price: 5000,
    status: day === 1 ? "paused" as const : "active" as const,
  }));
  assert.deepEqual(billingReminders(rows, new Date(2026, 11, 31)).map((r) => r.days), [0, 2, 3]);
});

test("구독 합계는 연 결제를 12로 나눠 넣고 홈 고정비와 같다", () => {
  const base = { id: 1, name: "음악", cat: "음악", status: "active" as const };
  const subs = [
    { ...base, cycle: "월" as const, price: 5000 },
    { ...base, cycle: "년" as const, price: 22000 },
    { ...base, cycle: "년" as const, price: 22000 },
    { ...base, cycle: "월" as const, price: 9000, status: "paused" as const },
  ];
  assert.equal(monthlyCost(subs[1]), 1833);
  assert.equal(monthlyTotal(subs), 8666);
  // 분류별로 나눠 더해도 전체 합계와 어긋나지 않도록 구독마다 반올림한다.
  assert.equal(monthlyTotal(subs.slice(0, 2)) + monthlyTotal(subs.slice(2)), monthlyTotal(subs));
  assert.equal(computeHomeBudget([], subs, new Date(2026, 11, 21)).fixedCost, monthlyTotal(subs));
});

test("구독 머리글자는 분류색 위에서 4.5:1 이상으로 읽힌다", () => {
  const luminance = (hex: string) => [1, 3, 5].reduce((sum, start, i) => {
    const c = parseInt(hex.slice(start, start + 2), 16) / 255;
    return sum + [0.2126, 0.7152, 0.0722][i] * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  }, 0);
  for (const sub of [...SUB_CATEGORY_OPTIONS.map(({ id }) => ({ cat: id })), ...SUBSCRIPTION_SEEDS]) {
    const back = luminance(subscriptionColor(sub));
    const ink = subscriptionInk(sub);
    const ratio = ink === "white" ? 1.05 / (back + 0.05) : (back + 0.05) / 0.05;
    assert.ok(["white", "black"].includes(ink) && ratio >= 4.5, `${sub.cat} ${ink} ${ratio.toFixed(2)}`);
  }
  assert.equal(subscriptionInk({ cat: "목록에 없는 분류" }), "var(--on-ink)");
});

test("분류별 구독료는 연 결제를 월로 환산해 더하고 합계와 맞는다", () => {
  const base = { id: 1, name: "구독", status: "active" as const };
  const subs = [
    { ...base, cat: "음악", cycle: "월" as const, price: 5000 },
    { ...base, cat: "음악", cycle: "년" as const, price: 60000 },
    { ...base, cat: "기타", cycle: "년" as const, price: 240000 },
    { ...base, cat: "쇼핑", cycle: "월" as const, price: 9000, status: "paused" as const },
  ];
  assert.deepEqual(monthlyByCategory(subs), [["기타", 20000], ["음악", 10000]]);
  assert.equal(monthlyByCategory(subs).reduce((sum, [, price]) => sum + price, 0), monthlyTotal(subs));
});
