// PC 설정 화면. 상태별 문구와 조작을 역할과 이름으로 확인한다. 누르는 흐름은 e2e 에서 본다.
import { render } from "./support/render";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h } from "react";
import type { PlanCheckout } from "@/data/plan/useUserPlan";
import type { BillingSummary } from "@/lib/billing/cycle";
import { checkoutTerms } from "@/lib/billing/messages";
import { ComingSoonCard } from "@/screens/settings/ComingSoonCard";
import { APPEARANCE_SOON, DATA_SOON, LEDGER_SOON, NOTIFICATIONS_SOON, SECURITY_SOON, toolsSoon } from "@/screens/settings/comingSoonItems";
import { canDeleteAccount } from "@/screens/settings/deleteAccountCheck";
import { DeleteAccountForm } from "@/screens/settings/DeleteAccountForm";
import { AccountView } from "@/screens/settings/sections/AccountView";
import { AppearanceSection } from "@/screens/settings/sections/Appearance";
import { DangerCard, ExportCard } from "@/screens/settings/sections/DataCards";
import { NotificationsSection } from "@/screens/settings/sections/Notifications";
import { PasswordCard } from "@/screens/settings/sections/PasswordCard";
import { AutoCategoryCard } from "@/screens/settings/sections/AutoCategoryCard";
import { checkNewPassword } from "@/screens/settings/sections/passwordCheck";
import { PaydayCard } from "@/screens/settings/sections/PaydayCard";
import { parsePaydayInput } from "@/screens/settings/sections/paydayInput";
import { profilePlanLabel } from "@/screens/settings/sections/planLabel";
import { ProfileCard } from "@/screens/settings/sections/ProfileCard";
import { ToolsSection } from "@/screens/settings/sections/Tools";
import type { DeleteAccountState } from "@/screens/settings/useDeleteAccount";
import type { PasswordForm } from "@/screens/settings/sections/usePasswordForm";
import { SettingsNav } from "@/screens/settings/SettingsNav";
import { filterSettingsSections, savesInstantly, SETTINGS_SECTIONS, settingsSectionId } from "@/screens/settings/settingsSections";
import type { Tweaks } from "@/types";

const noop = () => undefined;
const asyncNoop = async () => {};
const tweaks = { dark: true, accent: "mint", showCalendar: false, billingReminders: true } as Tweaks;

test("주소의 tab 으로 섹션을 고르고, 모르는 값이면 프로필을 연다", () => {
  assert.equal(settingsSectionId("account"), "account");
  assert.equal(settingsSectionId("nope"), "profile");
  assert.equal(settingsSectionId(null), "profile");
});

test("바로 저장된다는 말은 저장 단추가 없는 설정 섹션에만 붙인다", () => {
  assert.deepEqual(SETTINGS_SECTIONS.map(({ id }) => id).filter(savesInstantly), ["appearance", "ledger", "notifications"]);
});

test("설정 검색은 섹션 안의 설정 이름까지 찾는다", () => {
  assert.equal(filterSettingsSections("  ").length, 9);
  assert.deepEqual(filterSettingsSections("예산").map((section) => section.id), ["ledger"]);
  assert.deepEqual(filterSettingsSections("CSV").map((section) => section.id), ["data"]);
});

test("섹션 목록은 지금 섹션을 알리고, 결과가 없으면 말해 준다", () => {
  const nav = (query: string) => render(h(SettingsNav, { current: "data", onSelect: noop, query, onQuery: noop }));
  const view = nav("");
  view.get("navigation", "설정 섹션");
  view.get("searchbox", "설정 검색");
  assert.equal(view.all("button").length, 9);
  assert.deepEqual(view.all("button").filter((item) => item.attrs["aria-current"]).map((item) => item.name), ["데이터"]);
  const empty = nav("없는설정");
  assert.equal(empty.get("status").text, "“없는설정” 검색 결과가 없어요");
  assert.equal(empty.all("navigation").length, 0);
});

test("준비중 항목은 누를 수 있는 것을 하나도 그리지 않는다", () => {
  for (const groups of [APPEARANCE_SOON, LEDGER_SOON, NOTIFICATIONS_SOON, SECURITY_SOON, DATA_SOON, toolsSoon({ focus: 25, break: 5 })]) {
    const view = render(h(ComingSoonCard, { groups }));
    const items = view.all("listitem");
    assert.equal(items.length, groups.flatMap((group) => group.items).length);
    assert.ok(items.every((item) => item.text.endsWith("준비중")));
    for (const role of ["button", "switch", "combobox", "textbox", "spinbutton"]) assert.equal(view.all(role).length, 0);
    for (const { title } of groups) if (title) view.get("list", title);
  }
});

test("이미 있는 자동 분류와 정기결제 후보는 준비중이 아니라 거래 화면으로 잇는다", () => {
  const soon = LEDGER_SOON.flatMap((group) => group.items.map((item) => item.label));
  assert.ok(!soon.includes("자동 카테고리 인식"));
  assert.ok(!soon.includes("정기 결제 자동 등록"));
  const view = render(h(AutoCategoryCard));
  assert.equal(view.get("link", "자동 분류와 정기결제 후보 열기").attrs.href, "/dashboard/txns?tab=auto");
  assert.doesNotMatch(view.text, /준비중/);
});

test("도구 설정은 실제 타이머 시간을 적는다", () => {
  assert.match(render(h(ToolsSection)).get("note").text, /집중 25분, 휴식 5분으로 돌아가요/);
});

test("외관과 알림은 저장된 값을 보여 준다", () => {
  const view = render(h(AppearanceSection, { tweaks, setTweak: noop }));
  assert.equal(view.get("switch", "다크 모드").attrs["aria-checked"], "true");
  assert.equal(view.get("switch", "미니 달력 표시").attrs["aria-checked"], "false");
  view.get("group", "포인트 컬러");
  assert.deepEqual(view.all("button").map((item) => [item.name, item.attrs["aria-pressed"]]),
    [["노랑", "false"], ["코랄", "false"], ["민트", "true"], ["라일락", "false"]]);
  const alerts = render(h(NotificationsSection, { tweaks, setTweak: noop }));
  assert.equal(alerts.get("switch", "정기 구독 결제 알림").attrs["aria-checked"], "true");
  // 왼쪽 목록의 "알림" 을 카드와 묶음 제목이 되풀이하지 않는다.
  assert.equal(alerts.all("heading", "알림").length, 0);
  alerts.get("heading", "홈에 표시");
  alerts.get("list", "푸시 · 이메일");
});

test("고정 월급일은 1일부터 31일까지만 받는다", () => {
  assert.deepEqual(["1", " 31 ", "0", "32", "", "1.5", "-3", "열"].map(parsePaydayInput), [1, 31, null, null, null, null, null, null]);
});

test("날짜 칸은 고정일일 때만 보이고 오류를 칸에 잇는다", () => {
  const card = (type: "fixed" | "lastDay" | undefined, error = "") =>
    render(h(PaydayCard, { type, value: "40", error, changeType: noop, edit: noop, commit: noop, reset: noop }));
  assert.equal(card(undefined).all("textbox").length, 0);
  assert.equal(card("lastDay").all("textbox").length, 0);
  card("fixed").get("combobox", "월급일");
  const wrong = card("fixed", "1일부터 31일 사이의 날짜를 입력해 주세요.");
  const input = wrong.field("고정 월급일 (일)");
  assert.equal(input.attrs["aria-invalid"], "true");
  assert.equal(wrong.description(input), "1일부터 31일 사이의 날짜를 입력해 주세요.");
  assert.equal(wrong.all("alert").length, 1);
});

test("플랜을 모르는 동안에는 무료라고 하지 않는다", () => {
  const base = { signedIn: true, isLoading: false, isPro: false, isError: false };
  assert.equal(profilePlanLabel(base), "무료 플랜");
  assert.equal(profilePlanLabel({ ...base, isPro: true }), "Pro 플랜");
  assert.equal(profilePlanLabel({ ...base, isLoading: true }), "플랜 확인 중");
  assert.equal(profilePlanLabel({ ...base, isError: true }), "플랜 확인 실패");
  assert.equal(profilePlanLabel({ ...base, signedIn: false }), "로그인 필요");
});

test("프로필은 이메일을 글자로 보여 주고 저장 결과를 알린다", () => {
  const card = (message: { ok: boolean; text: string } | null, user: { email: string } | null = { email: "minji@example.com" }) =>
    render(h(ProfileCard, {
      user, planLabel: "무료 플랜",
      form: { current: "민지", fallback: "minji", value: "민지", edit: noop, save: asyncNoop, saving: false, canSave: false, message },
    }));
  const view = card(null);
  view.get("region", "프로필");
  assert.match(view.text, /minji@example\.com/);
  assert.equal(view.all("textbox").length, 1);
  assert.notEqual(view.get("button", "저장").attrs.disabled, undefined);
  assert.equal(card({ ok: true, text: "저장됐어요." }).get("status").text, "저장됐어요.");
  const failed = card({ ok: false, text: "저장에 실패했어요." });
  assert.equal(failed.description(failed.field("이름")), "저장에 실패했어요.");
  const guest = card(null, null);
  assert.match(guest.text, /비로그인/);
  assert.notEqual(guest.field("이름").attrs.disabled, undefined);
});

const password: PasswordForm = {
  values: { current: "", new: "", confirm: "" }, edit: noop, submit: asyncNoop, busy: false, message: null,
  authed: true, checking: false, socialOnly: false, disabled: false, canSubmit: true,
};

test("새 비밀번호는 길이와 일치를 먼저 확인한다", () => {
  assert.equal(checkNewPassword("1234567", "1234567")?.field, "new");
  assert.equal(checkNewPassword("12345678", "12345679")?.field, "confirm");
  assert.equal(checkNewPassword("12345678", "12345678"), null);
});

test("비밀번호 오류는 해당 칸에, 나머지 결과는 버튼 옆에 보인다", () => {
  const card = (patch: Partial<PasswordForm>, providers: string[] = ["email"]) => render(h(PasswordCard, { form: { ...password, ...patch }, providers }));
  const wrong = card({ message: { ok: false, field: "current", text: "현재 비밀번호를 확인해 주세요." } });
  assert.equal(wrong.description(wrong.field("현재 비밀번호")), "현재 비밀번호를 확인해 주세요.");
  assert.equal(wrong.all("alert").length, 1);
  assert.equal(card({ message: { ok: true, text: "비밀번호가 변경되었어요." } }).get("status").text, "비밀번호가 변경되었어요.");
  assert.match(card({ authed: false, disabled: true }).text, /로그인 후 변경할 수 있어요/);
  assert.match(card({ checking: true, disabled: true }).get("status").text, /로그인 방법을 확인하고 있어요/);

  const social = card({ socialOnly: true, disabled: true, canSubmit: false }, ["google"]);
  assert.match(social.get("note").text, /Google 계정으로 로그인 중이라/);
  assert.match(social.get("link").attrs.href, /^https:\/\/myaccount\.google\.com/);
  for (const label of ["현재 비밀번호", "새 비밀번호", "새 비밀번호 확인"]) assert.notEqual(social.field(label).attrs.disabled, undefined);
  assert.equal(card({ socialOnly: true }, ["unknown"]).all("link").length, 0);
});

test("내보내기 버튼은 무엇을 받는지 이름으로 구분된다", () => {
  const card = (patch: object) => render(h(ExportCard, {
    csvReady: true, jsonReady: true, exporting: false, error: "", exportCsv: noop, exportJson: noop, ...patch,
  }));
  assert.deepEqual(card({}).all("button").map((item) => item.name), ["거래 내역 다운로드", "주요 기록 다운로드"]);
  assert.notEqual(card({ csvReady: false }).get("button", "거래 내역 다운로드").attrs.disabled, undefined);
  assert.notEqual(card({ exporting: true }).get("button", "주요 기록 준비 중…").attrs.disabled, undefined);
  assert.equal(card({ error: "다운로드를 시작하지 못했어요." }).get("alert").text, "다운로드를 시작하지 못했어요.");
  assert.notEqual(render(h(DangerCard, { authed: false, onDelete: noop })).get("button", "계정 삭제").attrs.disabled, undefined);
});

test("계정 삭제는 확인 문구와, 비밀번호가 있는 계정이면 비밀번호까지 받는다", () => {
  assert.equal(canDeleteAccount({ confirmText: " 삭제 ", password: "", socialOnly: true }), true);
  assert.equal(canDeleteAccount({ confirmText: "삭제", password: "", socialOnly: false }), false);
  assert.equal(canDeleteAccount({ confirmText: "지움", password: "secret", socialOnly: false }), false);

  const state: DeleteAccountState = {
    password: "", setPassword: noop, confirmText: "", setConfirmText: noop, busy: false, checking: false,
    error: null, socialOnly: false, canSubmit: false, submit: asyncNoop, close: noop,
  };
  const form = (patch: Partial<DeleteAccountState>, billingNotice: string | null = null) =>
    render(h(DeleteAccountForm, { state: { ...state, ...patch }, providers: ["google"], billingNotice }));
  const view = form({ error: "재인증에 실패했어요." }, "먼저 구독을 해지해 주세요.");
  view.field("확인 문구");
  view.field("현재 비밀번호");
  assert.equal(view.get("alert").text, "재인증에 실패했어요.");
  assert.equal(view.get("status").text, "먼저 구독을 해지해 주세요.");
  const social = form({ socialOnly: true });
  assert.match(social.text, /Google 계정으로 로그인 중이라 비밀번호가 없어요/);
  assert.throws(() => social.field("현재 비밀번호"));
  assert.notEqual(form({ busy: true }).get("button", "삭제 중…").attrs.disabled, undefined);
});

const summary: BillingSummary = {
  status: "none", billing: null, cardLabel: null, currentPeriodEnd: null, nextChargeAt: null, amount: null,
  pending: false, cancelRequested: false, trialAvailable: true,
};
const plan: PlanCheckout = {
  access: "free", retry: noop, busy: false, notice: null, checkout: noop, resume: noop, changeCard: asyncNoop,
  cancel: async () => null, summary, closed: false, billingError: false, retryBilling: noop,
};
const account = (patch: Partial<PlanCheckout>, billing: "month" | "year" = "year") =>
  render(h(AccountView, { plan: { ...plan, ...patch }, billing, onBilling: noop }));

test("무료 계정에는 결제 조건과 비교표를 함께 보여 준다", () => {
  for (const trial of [true, false]) {
    for (const billing of ["month", "year"] as const) {
      const view = account({ summary: { ...summary, trialAvailable: trial } }, billing);
      const offer = checkoutTerms(billing, trial);
      view.get("button", offer.button);
      assert.ok(view.text.includes(offer.terms));
      view.get("radiogroup", "결제 주기");
      assert.equal(view.all("radio").filter((item) => item.attrs.checked !== undefined).length, 1);
      view.get("columnheader", "무료 · 이용 중");
    }
  }
  assert.notEqual(account({ busy: true }).get("button", "카카오페이를 여는 중…").attrs.disabled, undefined);
  assert.equal(account({ notice: "카카오페이 등록을 취소했어요." }).get("status").text, "카카오페이 등록을 취소했어요.");
});

test("결제 정보를 확인하지 못했으면 결제 버튼 대신 상태를 알린다", () => {
  const closed = account({ summary: null, closed: true });
  assert.match(closed.get("status").text, /결제 준비 중이에요/);
  assert.equal(closed.all("button").length, 0);
  assert.match(account({ summary: null }).get("status").text, /결제 정보를 확인하고 있어요/);
  const failed = account({ summary: null, billingError: true });
  assert.match(failed.get("alert").text, /결제 정보를 확인하지 못했어요/);
  failed.get("button", "다시 확인");
  for (const view of [closed, failed]) {
    assert.equal(view.all("radiogroup").length, 0);
    view.get("table", "무료와 Pro 비교");
  }
});

test("재가입 결제를 확인하는 중에는 업그레이드 대신 결제 상태를 보여 준다", () => {
  const view = account({ summary: { ...summary, status: "expired", billing: "month", pending: true }, notice: "안내" });
  assert.match(view.text, /결제 결과를 확인하고 있어요/);
  assert.equal(view.all("radiogroup").length, 0);
  assert.deepEqual(view.all("button").map((item) => item.name), ["구독 해지"]);
});

test("Pro 이거나 플랜을 모르면 비교표와 결제 버튼을 그리지 않는다", () => {
  const pro = account({ access: "pro", summary: { ...summary, status: "active", billing: "month" } });
  assert.match(pro.text, /Pro 플랜 이용 중/);
  assert.deepEqual(pro.all("button").map((item) => item.name), ["결제 수단 변경", "구독 해지"]);
  const states: Array<[PlanCheckout["access"], string, string[]]> = [
    ["unavailable", "status", []], ["checking", "status", []], ["error", "alert", ["다시 확인"]],
  ];
  for (const [access, role, buttons] of states) {
    const view = account({ access, summary: null });
    assert.equal(view.all(role).length, 1);
    assert.deepEqual(view.all("button").map((item) => item.name), buttons);
    assert.equal(view.all("table").length, 0);
  }
  assert.equal(pro.all("table").length, 0);
  assert.deepEqual(pro.all("link").map((item) => item.name), ["이용약관", "개인정보처리방침"]);
});
