import assert from "node:assert/strict";
import test from "node:test";
import { dayLabel, dotDate, shortDayLabel, upcomingDayLabel } from "@/lib/day-label";

test("표의 날짜 칸은 오늘과 어제에 이름을, 나머지에 요일을 붙인다", () => {
  assert.deepEqual(["2026-12-23", "2026-12-22", "2026-12-21"].map((date) => dayLabel(date, "2026-12-23")),
    ["오늘 12.23", "어제 12.22", "12.21 월"]);
  assert.equal(dayLabel("2026-12-31", "2027-01-01"), "어제 12.31");
});

test("다가오는 일은 이번 달이면 날과 요일, 달이 바뀌면 월도 적는다", () => {
  assert.deepEqual(["2026-12-23", "2026-12-24", "2026-12-25", "2027-01-02"].map((date) => upcomingDayLabel(date, "2026-12-23")),
    ["오늘", "내일", "25일 금", "1.2 토"]);
  assert.equal(upcomingDayLabel("2027-01-01", "2026-12-31"), "내일");
});

test("지난 기록과 점 날짜 표기", () => {
  assert.deepEqual(["2026-12-24", "2026-12-23", "2026-12-22", "2026-12-01"].map((date) => shortDayLabel(date, "2026-12-23")),
    ["내일", "오늘", "어제", "12.1"]);
  assert.equal(dotDate("2027-01-10"), "2027.01.10");
});
