import { render } from "./support/render";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h } from "react";
import { Avatar, Badge, Checkbox, Chip, Field, KeyValueList, Notice, PageHeader, ProgressBar, Row, RowList, SegmentedNav, StackedBar, Switch, Table, TextLink } from "@/components/ui";
import { ConfirmActions } from "@/components/ConfirmActions";
import { Brand } from "@/components/Brand";
import { eventColor } from "@/lib/categories";

const noop = () => {};

test("막대는 값 설명이 있으면 진행 막대, 문장만 있으면 그림으로 읽힌다", () => {
  const bar = render(h(ProgressBar, { value: 116, label: "외식 예산 사용률", valueText: "116% 사용, ₩12,600 초과", tone: "over", mark: 86.4 })).get("progressbar", "외식 예산 사용률");
  assert.equal(bar.attrs["aria-valuenow"], "100");
  assert.equal(bar.attrs["aria-valuetext"], "116% 사용, ₩12,600 초과");
  const picture = render(h(ProgressBar, { value: -5, label: "예산의 0% 사용, 이번 달은 42% 지났어요", marker: 42 }));
  assert.equal(picture.get("img").attrs["aria-valuenow"], undefined);
  assert.match(picture.html, /width:0%/);
  assert.match(picture.html, /left:42%/);
});

test("나눈 막대는 0 이하인 몫을 빼고 모두 없으면 그리지 않는다", () => {
  const parts = (...values: number[]) => values.map((value, i) => ({ value, tone: (["ink", "mid", "light"] as const)[i] }));
  assert.equal(render(h(StackedBar, { label: "원금 100%", parts: parts(10, 0, -1) })).html.match(/<span/g)?.length, 1);
  assert.equal(render(h(StackedBar, { label: "", parts: parts(0, -3) })).html, "");
});

test("스위치는 상태와 이름을 알린다", () => {
  const view = render(h("div", null,
    h("label", { htmlFor: "s" }, "결제 알림"), h(Switch, { id: "s", checked: true, onChange: noop }),
    h(Switch, { checked: false, disabled: true, "aria-label": "다크 모드" })));
  assert.equal(view.get("switch", "결제 알림").attrs["aria-checked"], "true");
  assert.equal(view.get("switch", "다크 모드").attrs["aria-checked"], "false");
  assert.ok("disabled" in view.get("switch", "다크 모드").attrs);
});

test("안쪽 라벨도 입력칸 이름이 되고 오류가 도움말을 대신한다", () => {
  const field = (error?: string) => render(h(Field, { label: "금액", labelPosition: "inside", size: "lg", hint: "원 단위", error, children: h("input", { inputMode: "numeric" }) }));
  assert.equal(field().description(field().field("금액")), "원 단위");
  const failed = field("금액을 적어 주세요");
  assert.equal(failed.field("금액").attrs["aria-invalid"], "true");
  assert.equal(failed.description(failed.field("금액")), "금액을 적어 주세요");
  assert.equal(failed.get("alert").text, "금액을 적어 주세요");
});

test("고르기 칸에만 공용 화살표를 하나 붙이고 뒤의 단위는 남긴다", () => {
  const field = (control: "select" | "input") => render(h(Field, { label: "결제일", trailing: "마다",
    children: control === "select" ? h("select", {}, h("option", { value: "1" }, "1일")) : h("input") }));
  const select = field("select");
  assert.ok(select.field("결제일"));
  assert.equal(select.html.match(/<svg/g)?.length, 1);
  assert.match(select.html, /<\/svg><\/span><span[^>]*>마다/);
  assert.equal(field("input").html.match(/<svg/g), null);
});

test("주소 탭은 지금 탭 하나만 현재 위치로 알린다", () => {
  const view = render(h(SegmentedNav, { "aria-label": "거래 보기", items: [
    { href: "/dashboard/txns", label: "내역", current: false }, { href: "/dashboard/txns?tab=budget", label: "예산", current: true },
  ] }));
  assert.equal(view.get("navigation").name, "거래 보기");
  assert.deepEqual(view.all("link").map((link) => [link.name, link.attrs.href, link.attrs["aria-current"]]),
    [["내역", "/dashboard/txns", undefined], ["예산", "/dashboard/txns?tab=budget", "page"]]);
});

test("칩은 고르기와 현재 보기를 다르게 알린다", () => {
  const view = render(h("div", null, h(Chip, { selected: false }, "카페"), h(Chip, { current: true }, "분석"), h(Chip, null, "점심")));
  assert.equal(view.get("button", "카페").attrs["aria-pressed"], "false");
  assert.equal(view.get("button", "분석").attrs["aria-current"], "page");
  assert.equal(view.get("button", "분석").attrs["aria-pressed"], undefined);
  assert.equal(view.get("button", "점심").attrs["aria-pressed"], undefined);
});

test("알림 줄은 부르는 쪽이 준 역할로 읽힌다", () => {
  const view = render(h(Notice, { role: "status", tone: "alert", action: h(TextLink, { href: "?tab=budget" }, "예산 보기") }, "이번 달 예산 초과"));
  assert.match(view.get("status").text, /이번 달 예산 초과/);
  assert.equal(view.get("link").name, "예산 보기");
  assert.equal(render(h(TextLink, { onClick: noop }, "확인하기")).get("button").attrs.type, "button");
});

test("화면 머리의 보조줄은 자리를 바꿔도 h1 하나와 순서를 지킨다", () => {
  const text = (subPlacement?: "above" | "inline" | "below") =>
    render(h(PageHeader, { title: "거래", sub: "설명", subPlacement }, h("i", null, "12월"))).text.replace(/\s/g, "");
  assert.deepEqual([text(), text("inline"), text("below")], ["설명거래12월", "거래설명12월", "거래12월설명"]);
});

test("목록 줄은 동작에 따라 링크·버튼·글이 된다", () => {
  const view = render(h(RowList, { "aria-label": "설정" },
    h("li", null, h(Row, { href: "/a", title: "테마", sub: "다크 모드" })),
    h("li", null, h(Row, { onClick: noop, title: "구독" })),
    h("li", null, h(Row, { title: "버전", trailing: "1.0" }))));
  assert.equal(view.get("list", "설정").tag, "ul");
  assert.equal(view.all("listitem").length, 3);
  assert.equal(view.all("link").length, 1);
  assert.equal(view.all("button").length, 1);
});

test("표·이름값 목록·체크박스·로고의 이름과 구조", () => {
  const table = render(h(Table, { caption: "월별 수입과 지출" }, h("tbody", null, h("tr", null, h("th", { scope: "row" }, "1월")))));
  assert.equal(table.get("table").name, "월별 수입과 지출");
  assert.equal(table.get("rowheader").name, "1월");
  assert.match(render(h(KeyValueList, { items: [{ label: "분류", value: "식비" }] })).html, /<dt>분류<\/dt><dd>식비<\/dd>/);
  assert.equal(render(h(Checkbox, { label: "아이디 기억하기" })).get("checkbox").name, "아이디 기억하기");
  assert.equal(render(h(Brand, { href: "/" })).get("link").name, "Dayflow 처음으로");
  assert.equal(render(h(Brand, { href: "/", label: null })).get("link").name, "Dayflow");
  assert.equal(render(h(Brand)).all("link").length, 0);
  assert.equal(render(h(Avatar, { name: "😀민지" })).text, "😀");
  assert.equal(render(h(Avatar, { name: "", fallback: "나" })).text, "나");
  assert.equal(render(h(Badge, { tone: "soon" }, "준비중")).text, "준비중");
});

test("확인 묶음은 열기 전에 항목 이름이 붙은 버튼 하나만 보인다", () => {
  const view = render(h(ConfirmActions, { name: "여행 경비", label: "삭제", busy: false, confirm: h("button", null, "삭제 확정") }));
  assert.deepEqual(view.all("button").map((button) => button.name), ["여행 경비 삭제"]);
});

test("일정 색은 분류를 먼저 따르고 모르는 분류만 저장된 색을 쓴다", () => {
  assert.equal(eventColor({ cat: "금융", color: "#4a8d5a" }), "var(--cat-money)");
  assert.equal(eventColor({ cat: "가족", color: "#123456" }), "#123456");
  assert.equal(eventColor({ cat: "가족", color: "" }), "var(--cat-etc)");
  assert.equal(eventColor({}), "var(--cat-etc)");
});
