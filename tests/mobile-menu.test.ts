import { render } from "./support/render";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h } from "react";
import { MenuView, type MenuViewProps } from "@/screens/mobile/tabs/menu/MenuView";
import { PAYDAY_OPTIONS, paydayPatch, paydayValue } from "@/screens/mobile/tabs/menu/payday";

const noop = () => {};
const menu = (patch: Partial<MenuViewProps> = {}) => render(h(MenuView, {
  name: "민지", email: "minji@example.com", plan: "무료 플랜", activeSubs: 3, monthlyCost: 21_833,
  reminders: false, payday: "d:10", imageTools: true,
  onReminders: noop, onPayday: noop, onNavigate: noop, onProfile: noop, ...patch,
}));

test("월급일 선택값과 환경설정을 서로 바꾼다", () => {
  assert.equal(paydayValue({}), "");
  assert.equal(paydayValue({ paydayType: "fixed", payday: 10 }), "d:10");
  assert.equal(paydayValue({ paydayType: "fixed" }), "d:25");
  assert.deepEqual(paydayPatch("d:10"), { paydayType: "fixed", payday: 10 });
  assert.deepEqual(paydayPatch(""), { paydayType: undefined });
  // 모든 선택지가 저장했다가 다시 읽어도 같은 값이다.
  for (const { value } of PAYDAY_OPTIONS) assert.equal(paydayValue(paydayPatch(value)), value);
});

test("내 메뉴는 플랜과 구독 합계를 확인된 만큼만 적는다", () => {
  const view = menu();
  assert.match(view.get("button", /minji@example\.com/).text, /무료 플랜/);
  assert.match(view.get("button", /구독 관리/).text, /3개 사용 중 · 매달 ₩21,833/);
  assert.doesNotMatch(menu({ plan: null }).text, /플랜/);
  assert.match(menu({ activeSubs: 0, monthlyCost: 0 }).get("button", /구독 관리/).text, /구독을 추가해 보세요/);
});

test("결제 알림 스위치와 월급일 선택칸에 이름과 설명이 있다", () => {
  const view = menu({ reminders: true });
  const toggle = view.get("switch", "정기 구독 결제 알림");
  assert.equal(toggle.attrs["aria-checked"], "true");
  assert.equal(view.description(toggle), "결제 3일 전부터 당일까지 홈에 표시");
  const payday = view.field("월급일");
  assert.equal(view.description(payday), "홈의 남은 예산 기준");
  assert.equal(view.all("option").length, PAYDAY_OPTIONS.length);
});

test("이미지 도구를 공개하지 않으면 계산기만 보인다", () => {
  assert.deepEqual(menu().all("link").map((link) => link.attrs.href), ["/tools/crop", "/tools/pdf"]);
  const hidden = menu({ imageTools: false });
  assert.equal(hidden.all("link").length, 0);
  hidden.get("button", /연봉 계산기/);
  hidden.get("button", /대출 이자 계산기/);
});
