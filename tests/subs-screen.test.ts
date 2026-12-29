import { render } from "./support/render";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h } from "react";
import type { Subscription } from "@/types";
import { SubFormDialog } from "@/screens/subs/SubFormDialog";
import { SubsView } from "@/screens/subs/SubsView";
import { billingWeek, nextPayment, sortSubRows, subRows, subsSummary, type SubsPhase } from "@/screens/subs/subsModel";

const today = new Date(2026, 11, 23);
const noop = () => {};
const base = { cat: "음악", price: 3300, cycle: "월", day: 23, status: "active" } as const;
const annual: Subscription = { ...base, id: 2, name: "도메인", cat: "기타", price: 22000, cycle: "년", next: "01.19", day: 19 };
const paused: Subscription = { ...base, id: 3, name: "왓챠", price: 12900, status: "paused" };

function screen(subs: Subscription[], phase: SubsPhase = "ready") {
  const rows = subRows(subs, today);
  return render(h(SubsView, {
    phase, rows: sortSubRows(rows, "due"), summary: subsSummary(subs), next: nextPayment(rows),
    week: billingWeek(rows, today), sortBy: "due", onSort: noop, onAdd: noop, onEdit: noop,
  }));
}

test("구독 화면은 다음 결제와 월 환산, 목록의 상태를 글자로 알린다", () => {
  const view = screen([{ ...base, id: 1, name: "iCloud+", started: "2021.04" }, annual, paused]);
  assert.match(view.text, /사용 중 2건 · 일시정지 1건/);
  assert.match(view.get("region", "다음 결제").text, /iCloud\+ 오늘 결제 ₩3,300 .*앞으로 7일 ₩3,300 결제 예정/);
  assert.match(view.get("region", "매달 나가는 돈 · 월 환산").text,
    /₩5,133 매월 결제 1건 ₩3,300 매년 결제 1건을 한 달로 ₩1,833 1년이면 ₩61,600/);

  assert.ok(view.get("table", "구독 목록"));
  const [, first, second, third] = view.all("row");
  assert.match(first.text, /iCloud\+ 음악 매월 23일 12월 23일 오늘 결제 2021\.04 ₩3,300$/);
  assert.match(second.text, /도메인 기타 매년 1월 19일 1월 19일 27일 뒤 — ₩22,000 매년 · 한 달 ₩1,833$/);
  assert.match(third.text, /왓챠 음악 매월 23일 일시정지 — ₩12,900 합계에서 제외$/);
  // 통합 검색이 이 줄로 바로 온다.
  assert.equal(first.attrs.id, "sub-1");
  assert.equal(first.attrs.tabindex, "-1");
  assert.equal(first.attrs["aria-label"], undefined);
  assert.deepEqual(view.all("button", /수정$/).map((item) => item.name), ["iCloud+ 수정", "도메인 수정", "왓챠 수정"]);
  assert.equal(view.get("button", "결제일순").attrs["aria-pressed"], "true");
});

test("같은 날 결제가 많으면 둘까지 적고 나머지는 이름만 낭독한다", () => {
  const view = screen(["가", "나", "다", "라"].map((name, id) => ({ ...base, id, name })));
  const week = view.get("list", "앞으로 7일 결제");
  assert.match(week.text, /^오늘 23 가 ₩3,300 나 ₩3,300 외 2건: 다, 라 목 24/);
  assert.equal(view.all("listitem").length, 7);
});

test("모두 일시정지했거나 결제일을 모르면 다음 결제 자리에 그 사실을 적는다", () => {
  const stopped = screen([paused]);
  assert.match(stopped.get("region", "다음 결제").text, /사용 중인 구독이 없어요 앞으로 7일은 결제가 없어요/);
  assert.match(stopped.get("region", "매달 나가는 돈 · 월 환산").text, /₩0 1년이면 ₩0$/);
  const unknown = screen([{ ...base, id: 1, name: "모름", day: undefined }]);
  assert.match(unknown.get("region", "다음 결제").text, /결제일을 적은 구독이 없어요/);
  assert.match(unknown.all("row")[1].text, /매월 — —/);
});

test("불러오는 중·실패·빈 목록에는 표와 합계를 그리지 않는다", () => {
  assert.match(screen([], "loading").get("status").text, /불러오는 중이에요/);
  assert.match(screen([], "error").get("alert").text, /구독을 불러오지 못했어요/);
  const empty = screen([], "empty");
  assert.ok(empty.get("button", "첫 구독 추가하기"));
  for (const phase of ["loading", "error", "empty"] as const) assert.equal(screen([], phase).all("table").length, 0);
});

const form = (sub?: Subscription) => render(h(SubFormDialog, {
  sub, today, onSave: async () => {}, onDelete: async () => {}, onClose: noop,
}));

test("구독 추가에는 상태와 삭제가 없고, 금액을 적기 전에는 요약을 그리지 않는다", () => {
  const view = form();
  assert.ok(view.get("heading", "구독 추가"));
  assert.ok(view.get("button", "추가하기"));
  assert.equal(view.all("group", "상태").length, 0);
  assert.equal(view.all("button", "삭제").length, 0);
  assert.equal(view.all("combobox", "결제 월").length, 0);
  assert.doesNotMatch(view.text, /1년이면/);
});

test("구독 수정은 결제 주기에 맞는 요약과 상태를 보여 준다", () => {
  const yearly = form(annual);
  assert.match(yearly.text, /1년이면 ₩22,000 · 한 달로 나누면 ₩1,833/);
  assert.ok(yearly.get("combobox", "결제 월"));
  assert.ok(yearly.get("button", "삭제"));
  assert.equal(yearly.get("button", "사용 중").attrs["aria-pressed"], "true");
  const stopped = form({ ...paused, day: 31 });
  assert.match(stopped.text, /1년이면 ₩154,800 · 매월 ₩12,900/);
  assert.match(stopped.text, /합계에서 빠지고 목록에는 남아요/);
  assert.equal(stopped.description(stopped.field("결제일")), "31일이 없는 달은 건너뛰어요.");
});
