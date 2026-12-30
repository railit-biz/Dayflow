import assert from "node:assert/strict";
import test from "node:test";
import {
  groupLedgerHistory,
  latestMonthBefore,
  ledgerFilterCounts,
  ledgerHistoryPage,
} from "@/screens/mobile/tabs/ledgerHistory";
import type { Txn } from "@/types";

function txn(id: number, date: string, overrides: Partial<Txn> = {}): Txn {
  return { id, date, type: "out", amount: -500, label: String(id), ...overrides };
}

test("a dense transaction day renders in batches while retaining its full total", () => {
  const denseDay = Array.from({ length: 2500 }, (_, i) => txn(i, "2026-12-16"));
  const older = txn(2501, "2026-12-15");
  const history = groupLedgerHistory([older, ...denseDay], "all");

  const first = ledgerHistoryPage(history, 1);
  assert.equal(first.hasMore, true);
  assert.deepEqual(first.days.map(({ date, total, items }) => [date, total, items.length]), [
    ["2026-12-16", -1_250_000, 100],
  ]);
  assert.deepEqual(first.days[0].items, denseDay.slice(0, 100));

  const second = ledgerHistoryPage(history, 2);
  assert.deepEqual(second.days[0].items, denseDay.slice(0, 200));
  assert.equal(second.days[0].total, first.days[0].total);

  const boundary = ledgerHistoryPage(history, 25);
  assert.equal(boundary.days[0].items.length, 2500);
  assert.equal(boundary.hasMore, true);

  const complete = ledgerHistoryPage(history, 26);
  assert.equal(complete.hasMore, false);
  assert.deepEqual(complete.days.flatMap(({ items }) => items), [...denseDay, older]);
});

test("sparse histories still show the newest ten dates first", () => {
  const txns = Array.from({ length: 14 }, (_, i) =>
    txn(i, `2026-12-${String(i + 1).padStart(2, "0")}`),
  );
  const history = groupLedgerHistory(txns, "all");
  const first = ledgerHistoryPage(history, 1);
  assert.equal(first.hasMore, true);
  assert.equal(first.days.length, 10);
  assert.equal(first.days[0].date, "2026-12-14");
  assert.equal(first.days.at(-1)?.date, "2026-12-05");
  assert.equal(ledgerHistoryPage(history, 2).hasMore, false);
});

test("filter counts and date totals use the same transaction categories", () => {
  const date = "2026-12-16";
  const txns = [
    txn(1, date, { cat: "구독" }),
    txn(2, date, { cat: "기타" }),
    txn(3, date, { type: "in", amount: 700 }),
    txn(4, date, { type: "in", cat: "월급", amount: 2000 }),
  ];

  assert.deepEqual(ledgerFilterCounts(txns), { all: 4, out: 2, in: 2, sub: 1, uncat: 2 });
  assert.equal(groupLedgerHistory(txns, "all")[0].total, 1700);
  assert.equal(groupLedgerHistory(txns, "out")[0].total, -1000);
  assert.equal(groupLedgerHistory(txns, "in")[0].total, 2700);
  assert.equal(groupLedgerHistory(txns, "sub")[0].total, -500);
  assert.equal(groupLedgerHistory(txns, "uncat")[0].total, 200);
  assert.deepEqual(ledgerHistoryPage(groupLedgerHistory([], "all"), 1), { days: [], hasMore: false });
});

test("같은 날 안에서는 최근 시각이 위로 오고 시각 없는 기록은 아래에 둔다", () => {
  const date = "2026-12-16";
  const txns = [
    txn(1, date, { time: "09:10" }),
    txn(2, date),
    txn(3, date, { time: "21:05" }),
    txn(4, date, { time: "09:10" }),
    txn(5, "2026-12-17", { time: "00:00" }),
  ];
  const history = groupLedgerHistory(txns, "all");
  assert.deepEqual(history.map(({ items }) => items.map(({ id }) => id)), [[5], [3, 1, 4, 2]]);
  assert.deepEqual(txns.map(({ id }) => id), [1, 2, 3, 4, 5]);
});

test("앞선 달은 기록이 있는 가장 가까운 달로 건너뛴다", () => {
  const txns = [txn(1, "2026-12-16"), txn(2, "2026-09-30"), txn(3, "2026-08-01")];
  assert.equal(latestMonthBefore(txns, "2027-01"), "2026-12");
  assert.equal(latestMonthBefore(txns, "2026-12"), "2026-09");
  assert.equal(latestMonthBefore(txns, "2026-08"), null);
});
