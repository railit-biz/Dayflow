import { render } from "./support/render";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { createElement } from "react";
import { daysBetween } from "@/lib/home-budget";
import { LEGAL_INFO, PRIVACY_PATH, TERMS_PATH } from "@/lib/legal";
import { priceLabel } from "@/lib/payments/pricing";
import * as demo from "@/screens/landing/demo";
import * as panels from "@/screens/landing/DemoPanels";
import { LandingPage } from "@/screens/landing/LandingPage";
import * as sample from "@/screens/landing/sample";

const landing = render(createElement(LandingPage));

test("랜딩은 절약이나 걸리는 시간을 약속하지 않고, 비율은 예시 예산에서 계산한 값뿐이다", () => {
  assert.doesNotMatch(landing.text, /절약|아꼈|전월|\d+분(이면| 만에)|\d+초|휴지통/);
  const percents = landing.text.match(/\d+\s*%/g) ?? [];
  const used = `${Math.round((sample.SAMPLE_MONTH.expense / sample.SAMPLE_MONTH.budget) * 100)}%`;
  assert.ok(percents.length > 0);
  assert.deepEqual([...new Set(percents)], [used]);
});

test("랜딩에 실제로 청구하는 가격과 해지·환불 안내를 적는다", () => {
  assert.ok(landing.text.includes(priceLabel("month")) && landing.text.includes(priceLabel("year")));
  assert.match(landing.text, /자동으로 결제돼요/);
  assert.match(landing.text, /7일 안에는 환불/);
});

test("랜딩 예시 금액은 서로 맞고 분류와 거래의 합이 한 달 합계를 넘지 않는다", () => {
  const { SAMPLE_MONTH: m, SAMPLE_CATEGORIES: categories, SAMPLE_TXNS: txns, SAMPLE_TODAY } = sample;
  const sum = (rows: readonly { amount: number }[]) => rows.reduce((total, row) => total + row.amount, 0);
  assert.equal(m.left, m.income - m.expense);
  assert.equal(m.remaining, m.budget - m.expense);
  assert.equal(m.perDay, 107_911);
  assert.equal(m.daysToPayday, daysBetween(new Date(`${SAMPLE_TODAY}T00:00`), new Date(2027, 0, 10)));
  assert.ok(sum(categories) <= m.expense);
  assert.ok(sum(txns.filter((txn) => txn.type === "out")) <= m.expense);
  assert.ok(sum(txns.filter((txn) => txn.type === "in")) <= m.income);
  for (const { name, amount } of categories) assert.ok(sum(txns.filter((txn) => txn.category === name)) <= amount, name);
});

test("랜딩은 메뉴와 바닥글을 뺀 내용을 main 하나로 감싸고 큰 제목은 하나다", () => {
  landing.get("main");
  const main = landing.html.slice(landing.html.indexOf("<main"), landing.html.indexOf("</main>"));
  assert.equal(landing.html.match(/<h1/g)?.length, 1);
  assert.match(main, /<h1/);
  assert.doesNotMatch(main, /<header|<footer/);
  landing.get("heading", "하루를, 종이에 적던 그대로. 디지털로 옮겼어요");
});

test("랜딩 메뉴의 주소는 모두 화면에 있는 구역이고 닫힌 메뉴는 눌리지 않는다", () => {
  const targets = landing.all("link").map((link) => link.attrs.href).filter((href) => href.startsWith("#") && href !== "#top");
  assert.ok(targets.length > 0);
  for (const href of new Set(targets)) assert.ok(landing.html.includes(`id="${href.slice(1)}"`), href);
  landing.get("navigation", "랜딩 메뉴"); // 닫힌 좁은 화면 메뉴는 inert 라 세지 않는다
  assert.equal(landing.get("button", "메뉴").attrs["aria-expanded"], "false");
});

test("랜딩 예시 그림에는 예시라는 설명이 붙는다", () => {
  assert.match(landing.text, /예시 데이터로 그렸어요/);
  assert.match(landing.text, /예시 데이터로 그린 화면이에요/);
  assert.equal(landing.get("table", "12월 거래 예시").attrs.role, undefined);
});

test("랜딩 바닥글에 약관과 개인정보처리방침, 사업자 정보가 남아 있다", () => {
  assert.equal(landing.get("link", "이용약관").attrs.href, TERMS_PATH);
  assert.equal(landing.get("link", "개인정보처리방침").attrs.href, PRIVACY_PATH);
  const business = landing.get("list", "사업자 정보").text;
  for (const key of ["company", "representative", "businessNumber", "mailOrderNumber", "address", "email"] as const) {
    if (LEGAL_INFO[key]) assert.ok(business.includes(LEGAL_INFO[key]), key);
  }
});

test("체험의 할 일은 빈 글을 넣지 않고 새 줄을 맨 위에 넣는다", () => {
  const { DEMO_TODOS: items, addTodo, removeTodo, toggleTodo } = demo;
  assert.equal(addTodo(items, "  "), items);
  assert.deepEqual(addTodo(items, " 빵 사기 ")[0], { id: 4, text: "빵 사기", done: false });
  assert.equal(addTodo([], "처음")[0].id, 1);
  assert.equal(toggleTodo(items, 1)[0].done, true);
  assert.deepEqual(removeTodo(items, 2).map((item) => item.id), [1, 3]);
});

test("체험의 할 일은 체크박스와 이름 있는 삭제 버튼을 두고, 모두 지우면 안내한다", () => {
  const props = { draft: "", onDraft() {}, onAdd() {}, onToggle() {}, onRemove() {} };
  const view = render(createElement(panels.TodoDemo, { ...props, items: demo.DEMO_TODOS }));
  assert.equal(view.field("할 일").attrs.type, "text");
  assert.ok("checked" in view.get("checkbox", "아침 운동 30분").attrs);
  view.get("button", "디자인 시안 발송 삭제");
  const empty = render(createElement(panels.TodoDemo, { ...props, items: [] }));
  assert.match(empty.text, /할 일을 모두 지웠어요/);
  assert.equal(empty.all("list").length, 0);
});

test("체험의 지출과 메모는 예시 금액과 실제로 센 글자 수를 보여 준다", () => {
  assert.match(render(createElement(panels.SpendDemo)).text, /이번 달 지출 · 예시 −₩1,601,100/);
  assert.deepEqual(demo.memoStats(" 두 단어\n"), { chars: 6, words: 2 });
  assert.match(render(createElement(panels.MemoDemo, { text: demo.DEMO_MEMO, onChange() {} })).text, /78자 · 20단어/);
});

test("랜딩 화면은 전역 클래스와 직접 적은 색을 쓰지 않는다", () => {
  const dir = "src/screens/landing";
  for (const file of readdirSync(dir)) {
    const source = readFileSync(`${dir}/${file}`, "utf8");
    if (file.endsWith(".css")) assert.doesNotMatch(source, /#[\da-f]{3,8}\b|:global/i, file);
    else assert.doesNotMatch(source, /className="|import "[^"]+\.css"/, file);
  }
});
