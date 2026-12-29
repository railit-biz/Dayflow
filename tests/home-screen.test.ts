import assert from "node:assert/strict";
import test from "node:test";
import { homeLayout, moveWidget } from "@/lib/home-widgets";
import { neighborTask, splitTasks } from "@/screens/home/checklistOrder";
import { homeRows } from "@/screens/home/homeRows";
import { monthProgress } from "@/lib/month-progress";
import { keepFocus } from "@/screens/home/keepFocus";
import type { ChecklistTask } from "@/types";

const top = { kind: "split", left: ["budget"], right: ["upcoming"], stretch: true };

test("기본 홈은 첫 줄과 두 열을 2:1 로 나눈다", () => {
  assert.deepEqual(homeRows(homeLayout(false).order), [
    top,
    { kind: "split", left: ["board", "recent"], right: ["tasks", "calendar"], stretch: false },
  ]);
});

test("위젯 하나를 옮기거나 숨겨도 나머지의 2:1 배치는 그대로다", () => {
  const moved = moveWidget(moveWidget(homeLayout(false), "recent", -1), "recent", -1);
  assert.deepEqual(homeRows(moved.order), [
    top,
    { kind: "split", left: ["recent", "board"], right: ["tasks", "calendar"], stretch: false },
  ]);
  assert.deepEqual(homeRows(["budget", "upcoming", "board", "tasks", "recent"]), [
    top,
    { kind: "split", left: ["board", "recent"], right: ["tasks"], stretch: false },
  ]);
  assert.deepEqual(homeRows(["budget", "board", "tasks"]), [
    { kind: "split", left: ["budget", "board"], right: ["tasks"], stretch: false },
  ]);
});

test("한쪽 칸에만 위젯이 남으면 빈 칸을 두지 않는다", () => {
  assert.deepEqual(homeRows(["budget", "upcoming", "tasks", "calendar"]), [
    top,
    { kind: "fill", ids: ["tasks", "calendar"] },
  ]);
  assert.deepEqual(homeRows(["board"]), [{ kind: "fill", ids: ["board"] }]);
  assert.deepEqual(homeRows([]), []);
});

test("좁은 창에서는 사용자가 정한 순서 그대로 한 줄로 쌓는다", () => {
  const order = ["tasks", "budget", "upcoming", "board", "recent", "calendar"] as const;
  assert.deepEqual(homeRows(order, true), [{ kind: "stack", ids: [...order] }]);
  assert.deepEqual(homeRows([], true), []);
});

test("예산 막대의 오늘 표시는 이번 달 안에서 센다", () => {
  assert.equal(monthProgress(new Date(2026, 11, 1)), 3);
  assert.equal(monthProgress(new Date(2026, 11, 31)), 100);
  assert.equal(monthProgress(new Date(2026, 1, 14)), 50);
});

test("할 일을 끝내거나 지우면 다음 항목, 마지막이면 앞 항목이 포커스를 받는다", () => {
  const task = (id: number, completedAt?: string): ChecklistTask =>
    ({ id, text: String(id), done: !!completedAt, completedAt });
  const { pending, completed } = splitTasks([task(1), task(2, "2026-12-02"), task(3), task(4, "2026-12-01")]);
  assert.deepEqual(pending.map((t) => t.id), [1, 3]);
  assert.deepEqual(completed.map((t) => t.id), [4, 2]);
  assert.equal(neighborTask(pending, 1)?.id, 3);
  assert.equal(neighborTask(pending, 3)?.id, 1);
  assert.equal(neighborTask([task(1)], 1), undefined);
});

test("지운 항목에 있던 포커스만 옮기고 사용자가 다른 곳으로 갔으면 그대로 둔다", (t) => {
  const page: { activeElement: unknown; body: object } = { activeElement: null, body: {} };
  const before = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", { value: page, configurable: true });
  t.after(() => before
    ? Object.defineProperty(globalThis, "document", before)
    : Reflect.deleteProperty(globalThis, "document"));
  const button = {};
  const row = { contains: (node: unknown) => node === button } as unknown as HTMLElement;
  let moved = 0;
  const target = () => ({ focus: () => { moved += 1; } }) as unknown as HTMLElement;

  page.activeElement = {};
  assert.equal(keepFocus(row, target), undefined);
  assert.equal(keepFocus(null, target), undefined);

  page.activeElement = button;
  const move = keepFocus(row, target);
  page.activeElement = page.body;
  move?.();
  assert.equal(moved, 1);
  page.activeElement = {};
  move?.();
  assert.equal(moved, 1);
});
