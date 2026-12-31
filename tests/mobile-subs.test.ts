import { render } from "./support/render";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h } from "react";
import { SubsAll, SubsTotal, SubsUpcoming } from "@/screens/mobile/screens/subscriptions/SubsSections";
import { ALL, subsView } from "@/screens/mobile/screens/subscriptions/subsView";
import { ThemeOptions } from "@/screens/mobile/screens/Theme";
import type { Subscription } from "@/types";

const noop = () => {};
const today = new Date(2026, 11, 23);
const sub = (patch: Partial<Subscription>): Subscription =>
  ({ id: 1, name: "구독", cat: "기타", price: 1000, cycle: "월", day: 23, status: "active", ...patch });

const all = [
  sub({ id: 1, name: "도메인", cat: "기타", price: 24_000, cycle: "년", day: 30, next: "12.30" }),
  sub({ id: 2, name: "노션", cat: "업무 도구", price: 12_000, day: 2 }),
  sub({ id: 3, name: "iCloud", cat: "클라우드", price: 3300, day: 23 }),
  sub({ id: 4, name: "왓챠", cat: "엔터테인먼트", price: 12_900, day: 1, status: "paused" }),
  sub({ id: 5, name: "신문", cat: "옛 분류", price: 500, day: 24 }),
];

test("합계와 분류별 금액은 연 결제를 월로 나누고 일시정지를 뺀다", () => {
  const view = subsView(all, ALL, today);
  assert.equal(view.total, 2000 + 12_000 + 3300 + 500);
  assert.equal(view.activeCount, 4);
  assert.deepEqual(view.topCategories, [["업무 도구", 12_000], ["클라우드", 3300], ["기타", 2000]]);
});

test("다가오는 결제는 7일 안의 사용 중인 구독만 가까운 순으로 담는다", () => {
  assert.deepEqual(subsView(all, ALL, today).upcoming.map(({ sub: s, daysAway }) => [s.name, daysAway]),
    [["iCloud", 0], ["신문", 1], ["도메인", 7]]);
});

test("분류를 고르면 그 구독만 남고 없는 분류면 전체로 돌아간다", () => {
  const view = subsView(all, ALL, today);
  assert.deepEqual(view.filters, [ALL, "업무 도구", "엔터테인먼트", "클라우드", "기타", "옛 분류"]);
  assert.deepEqual(view.visible.map((s) => s.name), ["노션", "iCloud", "신문", "도메인", "왓챠"]);
  assert.deepEqual(subsView(all, "클라우드", today).visible.map((s) => s.name), ["iCloud"]);
  assert.equal(subsView(all, "독서", today).filter, ALL);
});

test("구독 화면은 결제일·분류·일시정지를 글로 알린다", () => {
  const view = subsView(all, ALL, today);
  const total = render(h(SubsTotal, view));
  assert.match(total.get("region", "매달 나가는 돈 · 월 환산").text, /₩17,800.*사용 중 4개.*업무 도구.*₩12,000/);

  // 분류가 하나면 합계와 같은 금액을 한 번 더 적지 않는다.
  const one = render(h(SubsTotal, subsView([all[1]], ALL, today))).text;
  assert.match(one, /₩12,000/);
  assert.doesNotMatch(one, /업무 도구/);

  const upcoming = render(h(SubsUpcoming, { upcoming: view.upcoming, onEdit: noop }));
  assert.match(upcoming.get("button", /도메인/).text, /7일 뒤.*매년 12월 30일.*₩24,000/);
  assert.equal(render(h(SubsUpcoming, { upcoming: [], onEdit: noop })).html, "");

  const list = render(h(SubsAll, { ...view, onFilter: noop, onEdit: noop }));
  list.get("region", "전체 구독");
  list.get("group", "분류");
  assert.equal(list.get("button", "전체").attrs["aria-pressed"], "true");
  assert.match(list.get("button", /노션/).name, /업무 도구 · 매월 2일/);
  assert.match(list.get("button", /왓챠/).text, /일시정지/);
  assert.doesNotMatch(list.get("button", /노션/).text, /일시정지/);

  const single = subsView([all[1]], ALL, today);
  assert.equal(render(h(SubsAll, { ...single, onFilter: noop, onEdit: noop })).all("group").length, 0);
});

test("테마 화면은 지금 고른 모드와 색을 알린다", () => {
  const view = render(h(ThemeOptions, { dark: true, accent: "mint", onDark: noop, onAccent: noop }));
  assert.equal(view.get("group", "화면 모드").role, "group");
  assert.deepEqual(view.all("button").filter((b) => b.attrs["aria-pressed"] === "true").map((b) => b.name), ["어둡게", "민트"]);
  assert.match(view.text, /바꾼 설정은 바로 저장돼요/);
});
