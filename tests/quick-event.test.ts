import assert from "node:assert/strict";
import test from "node:test";
import { DOW, toLocalYmd } from "@/lib/date";
import { parseQuick, QUICK_EXAMPLES, quickDraft, quickFormDraft, quickWhen } from "@/screens/calendar/quickEvent";

const parse = (text: string, today = new Date(2026, 11, 23)) => {
  const parsed = parseQuick(text, today);
  assert.ok(parsed);
  return parsed;
};

test("예시 옆 설명은 어느 요일에 열어도 해석한 날짜와 같다", () => {
  for (let i = 0; i < 7; i++) {
    const today = new Date(2026, 11, 21 + i);
    for (const { text, when } of QUICK_EXAMPLES) {
      const parsed = parse(text, today);
      const days = Math.round((parsed.date.getTime() - today.getTime()) / 86_400_000);
      if (when === "내일") assert.equal(days, 1);
      else {
        assert.equal(`돌아오는 ${DOW[parsed.date.getDay()]}요일`, when);
        assert.ok(days >= 1 && days <= 7);
      }
    }
  }
  assert.deepEqual(QUICK_EXAMPLES.map(({ text }) => parse(text).hour), [15, 10, 19]);
});

test("한 줄을 일정과 폼 초안으로 바꾼다", () => {
  const parsed = parse("내일 오후 3시 팀 스탠드업");
  assert.deepEqual(quickDraft(parsed), {
    title: "팀 스탠드업", date: "2026-12-24", startTime: "15:00", allDay: undefined, repeat: undefined,
    cat: "업무", color: "var(--cat-work)",
  });
  assert.equal(quickFormDraft(parsed, "").endTime, "16:00");
  assert.equal(quickWhen(parsed), "12월 24일 (목) · 오후 3:00");
  assert.equal(quickWhen(parse("매주 화요일 9시")), "12월 29일 (화) · 오전 9:00 · 매주 반복");
  assert.equal(quickWhen(parse("5/15 종일 여행")), "5월 15일 (토) · 종일");
});

test("비었거나 잘못 읽힌 한 줄은 날짜를 채우지 않는다", () => {
  const today = new Date(2026, 11, 23);
  assert.equal(parseQuick("   ", today), null);
  assert.deepEqual(quickFormDraft(null, " "), { title: "" });
  const wrong = parse("2/30 회의");
  assert.ok(wrong.error);
  assert.equal(quickFormDraft(wrong, "2/30 회의").date, "");
  assert.equal(toLocalYmd(today), "2026-12-23");
});
