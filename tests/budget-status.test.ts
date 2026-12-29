import assert from "node:assert/strict";
import test from "node:test";
import { BUDGET_NEAR_PERCENT, budgetUsage } from "@/lib/budget-status";
import { computeHomeBudget } from "@/lib/home-budget";
import type { Txn } from "@/types";

test("85%부터 거의 다 씀, 100%부터 초과다", () => {
  assert.equal(BUDGET_NEAR_PERCENT, 85);
  assert.equal(budgetUsage(84_000, 100_000).status, "normal");
  assert.equal(budgetUsage(85_000, 100_000).status, "near");
  assert.deepEqual(budgetUsage(100_000, 100_000), { status: "over", percent: 100, remaining: 0, excess: 0 });
  assert.deepEqual(budgetUsage(92_600, 80_000), { status: "over", percent: 116, remaining: 0, excess: 12_600 });
});

test("돈이 남아 있으면 반올림해서 100%여도 초과가 아니다", () => {
  assert.deepEqual(budgetUsage(99_600, 100_000), { status: "near", percent: 100, remaining: 400, excess: 0 });
});

test("예산이 없으면 비교하지 않는다", () => {
  assert.equal(budgetUsage(5000, 0).status, "normal");
});

test("홈의 남은 예산도 같은 기준을 쓴다", () => {
  const now = new Date(2026, 11, 21);
  const tone = (spent: number) => computeHomeBudget([
    { id: 1, label: "급여", date: "2026-12-01", type: "in", amount: 100_000 },
    { id: 2, label: "장보기", date: "2026-12-02", type: "out", amount: -spent },
  ] satisfies Txn[], [], now).tone;
  assert.deepEqual([84_000, 85_000, 99_600, 100_000].map(tone), ["ok", "tight", "tight", "over"]);
});
