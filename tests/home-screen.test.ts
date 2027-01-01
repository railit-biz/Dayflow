import assert from "node:assert/strict";
import test from "node:test";
import { hasVisibleWidget, homeLayout, moveWidget, toggleWidget, visibleWidgets } from "@/lib/home-widgets";
import { neighborTask, splitTasks, taskInHash } from "@/screens/home/checklistOrder";
import { homeColumns, placeInColumn, swapSides, toggleInColumns } from "@/screens/home/homeColumns";
import { monthProgress } from "@/lib/month-progress";
import { keepFocus } from "@/screens/home/keepFocus";
import type { ChecklistTask } from "@/types";

test("PC 홈은 맨 앞 위젯이 있는 단을 왼쪽에 둔다", () => {
  assert.equal(homeColumns(homeLayout(false).order), "wideFirst");
  assert.equal(homeColumns(moveWidget(homeLayout(false), "budget", 1).order), "narrowFirst");
});

test("위젯을 옮기거나 숨겨도 왼쪽·오른쪽 칸은 그대로고, 바꾸기를 눌러야 바뀐다", () => {
  const all = () => true;
  const layout = homeLayout(false);
  const wide = (order: readonly string[]) => order.filter((id) => ["budget", "board", "recent"].includes(id));

  const moved = placeInColumn(layout, "budget", 2, all);
  assert.deepEqual(wide(moved.order), ["board", "recent", "budget"]);
  assert.equal(homeColumns(moved.order), "wideFirst");
  assert.equal(placeInColumn(layout, "budget", 3, all), layout);

  const hidden = toggleInColumns(layout, "budget", all);
  assert.equal(homeColumns(visibleWidgets(hidden, all)), "wideFirst");

  const swapped = swapSides(layout, all);
  assert.equal(homeColumns(swapped.order), "narrowFirst");
  assert.deepEqual(wide(swapped.order), wide(layout.order));
  assert.deepEqual(wide(swapSides(swapped, all).order), wide(layout.order));
  const narrowHidden = toggleInColumns(swapped, "upcoming", all);
  assert.equal(homeColumns(visibleWidgets(narrowHidden, all)), "narrowFirst");
});

test("한쪽 위젯만 켜면 그 단이 전체 폭을 쓴다", () => {
  assert.equal(homeColumns(["board"]), "wideOnly");
  assert.equal(homeColumns(["upcoming", "tasks"]), "narrowOnly");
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
