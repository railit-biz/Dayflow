import { render } from "./support/render";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h, Fragment } from "react";
import type { PlanCheckout } from "@/data/plan/useUserPlan";
import type { BillingSummary } from "@/lib/billing/cycle";
import { PRIVACY_PATH, TERMS_PATH } from "@/lib/legal";
import { AccountCard } from "@/screens/mobile/screens/profile/AccountCard";
import { PlanSection } from "@/screens/mobile/screens/profile/PlanSection";
import { AccountMenu, AppMenu, DataMenu, ExitMenus } from "@/screens/mobile/screens/profile/ProfileMenus";
import { profileStats, syncState } from "@/screens/mobile/screens/profile/profileStats";

const noop = () => {};

const summary: BillingSummary = {
  status: "active", billing: "month", cardLabel: null, currentPeriodEnd: "2027-01-30T15:30:00.000Z",
  nextChargeAt: "2027-01-30T15:30:00.000Z", amount: 3900, pending: false, cancelRequested: false, trialAvailable: false,
};

const plan = (patch: Partial<PlanCheckout>) => render(h(PlanSection, {
  onUpgrade: noop,
  checkout: {
    access: "free", retry: noop, busy: false, notice: null, checkout: noop, resume: noop,
    changeCard: async () => {}, cancel: async () => null, summary: null, closed: false,
    billingError: false, retryBilling: noop, ...patch,
  } as PlanCheckout,
}));
const buttons = (patch: Partial<PlanCheckout>) => plan(patch).all("button").map((button) => button.name);

test("기록 통계는 이번 달과 전체를 세고 첫 기록한 날을 1일째로 본다", () => {
  const today = new Date(2026, 11, 23);
  assert.deepEqual(profileStats([], today), { month: 0, total: 0, days: 0 });
  assert.deepEqual(profileStats([{ date: "2026-12-23" }], today), { month: 1, total: 1, days: 1 });
  assert.deepEqual(profileStats([{ date: "2026-12-01" }, { date: "2026-11-30" }], today), { month: 1, total: 2, days: 24 });
  // 앞으로의 날짜만 적어 두어도 음수가 되지 않는다.
  assert.equal(profileStats([{ date: "2026-12-25" }], today).days, 1);
});

test("저장 안내는 체험과 로그인 상태를 구분한다", () => {
  assert.equal(syncState("mock", true).state, "체험 중");
  assert.equal(syncState("live", true).state, "켜짐");
  assert.equal(syncState("live", false).state, "꺼짐");
});

test("결제 상태마다 필요한 버튼만 있다", () => {
  const upgrade = plan({}).get("button");
  assert.match(upgrade.name, /^Pro로 업그레이드/);
  assert.doesNotMatch(upgrade.text, /무료 체험/);
  assert.match(plan({ summary: { ...summary, status: "none", trialAvailable: true } }).get("button").text, /무료 체험/);

  assert.deepEqual(buttons({ access: "checking" }), []);
  assert.match(plan({ access: "checking" }).get("status").text, /확인하고 있어요/);
  assert.deepEqual(buttons({ access: "error" }), ["다시 확인"]);
  plan({ access: "error" }).get("alert");

  assert.deepEqual(buttons({ access: "free", summary: { ...summary, status: "expired", pending: true } }), ["구독 해지"]);
  assert.deepEqual(buttons({ access: "pro", summary }), ["결제 수단 변경", "구독 해지"]);
  assert.deepEqual(buttons({ access: "pro", summary: { ...summary, status: "canceled" } }), ["다시 구독하기"]);
  assert.deepEqual(buttons({ access: "pro", billingError: true }), ["다시 확인"]);
  assert.equal(plan({ access: "pro" }).html, "");
  assert.equal(plan({ access: "unavailable" }).html, "");
});

test("계정 카드는 플랜을 확인했을 때만 적는다", () => {
  const card = (access: PlanCheckout["access"]) =>
    render(h(AccountCard, { name: "민지", access, stats: { month: 30, total: 1275, days: 357 } })).get("region", "내 계정").text;
  assert.match(card("free"), /무료 플랜 · 스티커 3장.*30건.*1,275건.*357일째/);
  assert.match(card("pro"), /Pro 플랜 · 스티커 12장/);
  assert.doesNotMatch(card("checking"), /플랜/);
});

test("앱 정보에 문의·약관·처리방침 링크가 있다", () => {
  const view = render(h(AppMenu, { supportEmail: "help@example.com", version: "1.2.3" }));
  assert.deepEqual(view.all("link").map((link) => link.attrs.href), ["mailto:help@example.com", TERMS_PATH, PRIVACY_PATH]);
  assert.equal(view.get("link", "이용약관").attrs.target, "_blank");
  assert.match(view.get("region", "앱 정보").text, /v1\.2\.3/);
});

test("비밀번호 변경과 계정 삭제는 실제 계정에만, 내보내기는 거래가 있을 때만 된다", () => {
  const view = (liveAccount: boolean, txnCount: number) => render(h(Fragment, null,
    h(AccountMenu, { name: "민지", email: "minji@example.com", liveAccount, onEditProfile: noop, onChangePassword: noop }),
    h(DataMenu, { sync: syncState("live", true), txnCount, onExport: noop }),
    h(ExitMenus, { liveAccount, onSignOut: noop, onDelete: noop })));

  const live = view(true, 275);
  live.get("button", /^비밀번호 변경/);
  live.get("button", /^계정 삭제/);
  live.get("button", "로그아웃");
  assert.match(live.get("button", /^거래 내역 내보내기/).text, /275건/);

  const demo = view(false, 0);
  assert.equal(demo.all("button", /비밀번호 변경|계정 삭제/).length, 0);
  assert.ok("disabled" in demo.get("button", /^거래 내역 내보내기/).attrs);
});
