import assert from "node:assert/strict";
import test from "node:test";
import { hasVisibleWidget, homeLayout, moveWidget, toggleWidget, visibleWidgets } from "@/lib/home-widgets";
import { neighborTask, splitTasks, taskInHash } from "@/screens/home/checklistOrder";
import { homeCells } from "@/screens/home/homeCells";
import { monthProgress } from "@/lib/month-progress";
import { keepFocus } from "@/screens/home/keepFocus";
import type { ChecklistTask } from "@/types";

const sizes = (ids: Parameters<typeof homeCells>[0]) => homeCells(ids).map(({ id, size }) => `${id} ${size}`);

test("기본 홈은 세 줄을 모두 2:1 로 나눈다", () => {
  assert.deepEqual(sizes(homeLayout(false).order), [
    "budget wide", "upcoming narrow", "board wide", "tasks narrow", "recent wide", "calendar narrow",
  ]);
});

test("위젯 하나를 옮기거나 숨겨도 이웃한 넓은 카드와 좁은 카드는 2:1 로 묶인다", () => {
  assert.deepEqual(sizes(moveWidget(homeLayout(false), "budget", 1).order).slice(0, 2), ["upcoming narrow", "budget wide"]);
  assert.deepEqual(sizes(["budget", "upcoming", "board", "tasks", "recent"]).at(-1), "recent full");
  assert.deepEqual(sizes(["budget", "board", "tasks"]), ["budget full", "board wide", "tasks narrow"]);
});

test("좁은 카드끼리는 반반, 짝이 없으면 한 줄을 채운다", () => {
  assert.deepEqual(sizes(["upcoming", "tasks", "calendar"]), ["upcoming half", "tasks half", "calendar full"]);
  assert.deepEqual(sizes(["board"]), ["board full"]);
  assert.deepEqual(sizes([]), []);
});

test("위젯은 켜 두고 그릴 수도 있을 때만 화면에 나온다", () => {
  const layout = toggleWidget(homeLayout(false), "budget");
  const canShow = (id: string) => id !== "calendar";
  assert.deepEqual(visibleWidgets(layout, canShow), ["upcoming", "board", "tasks", "recent"]);
  assert.deepEqual(toggleWidget(layout, "budget").hidden, []);
  assert.equal(hasVisibleWidget({ ...layout, hidden: layout.order.filter((id) => id !== "calendar") }, canShow), false);
});

test("주소의 # 가 가리키는 할 일을 찾는다", () => {
  const tasks: ChecklistTask[] = [{ id: 3, text: "메일", done: true }, { id: "a-b", text: "운동", done: true }];
  assert.equal(taskInHash("#todo-3", tasks)?.text, "메일");
  assert.equal(taskInHash("#todo-a-b", tasks)?.text, "운동");
  assert.equal(taskInHash("#sticky-3", tasks), undefined);
  assert.equal(taskInHash("", tasks), undefined);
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
