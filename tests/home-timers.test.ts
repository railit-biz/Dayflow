import assert from "node:assert/strict";
import test from "node:test";
import { formatClock, formatStopwatch, lapRows, runCountdown } from "@/screens/home/timers/clock";
import { addSession, readSessions } from "@/screens/home/timers/pomodoroLog";

test("타이머는 초마다 알리고 끝나면 한 번만 알린다", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: 1_000_000 });
  const ticks: number[] = [];
  let ended = 0;
  runCountdown(1_000_000 + 2500, (sec) => ticks.push(sec), () => { ended += 1; });
  for (let i = 0; i < 40; i++) t.mock.timers.tick(100);
  assert.deepEqual(ticks, [3, 2, 1]);
  assert.equal(ended, 1);
});

test("숨은 탭에서 콜백이 늦게 와도 실제 시각으로 남은 시간과 끝을 계산한다", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 0 });
  const queue: (() => void)[] = [];
  t.mock.method(globalThis, "setTimeout", (fn: () => void) => { queue.push(fn); return queue.length; });
  const ticks: number[] = [];
  let ended = 0;
  runCountdown(25 * 60_000, (sec) => ticks.push(sec), () => { ended += 1; });
  t.mock.timers.setTime(60_000);
  queue.shift()?.();
  assert.equal(ticks.at(-1), 24 * 60);
  t.mock.timers.setTime(26 * 60_000);
  queue.shift()?.();
  assert.equal(ended, 1);
  assert.equal(queue.length, 0);
});

test("멈춘 타이머는 더 알리지 않는다", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: 0 });
  let ended = 0;
  const stop = runCountdown(1000, () => {}, () => { ended += 1; });
  stop();
  t.mock.timers.tick(5000);
  assert.equal(ended, 0);
});

test("랩은 구간과 누적 시간을 최근 기록부터 보여 준다", () => {
  assert.deepEqual(lapRows([12_340, 20_000]), [
    { no: 2, split: 7660, total: 20_000 },
    { no: 1, split: 12_340, total: 12_340 },
  ]);
  assert.equal(formatStopwatch(72_345), "01:12.34");
  assert.equal(formatClock(1500), "25:00");
});

test("집중 횟수는 날짜와 계정별로 남고 저장할 수 없으면 null 을 돌려준다", () => {
  const data = new Map<string, string>();
  const storage = () => ({
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
  });
  assert.equal(addSession("a", "2026-12-29", storage), 1);
  assert.equal(addSession("a", "2026-12-29", storage), 2);
  assert.equal(readSessions("a", "2026-12-29", storage), 2);
  assert.equal(readSessions("b", "2026-12-29", storage), 0);
  assert.equal(readSessions("a", "2026-12-30", storage), 0);
  assert.equal(addSession("a", "2026-12-30", storage), 1);

  data.set("dayflow.pomodoro.a", "{broken");
  assert.equal(readSessions("a", "2026-12-30", storage), 0);
  const blocked = () => { throw new Error("SecurityError"); };
  assert.equal(readSessions("a", "2026-12-30", blocked), 0);
  assert.equal(addSession("a", "2026-12-30", blocked), null);
});
