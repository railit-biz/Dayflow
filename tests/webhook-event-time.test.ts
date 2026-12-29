import assert from "node:assert/strict";
import test from "node:test";
import { parseEventTime } from "@/lib/webhooks/event-time";

test("시간대가 있는 실제 시각만 발생 시각으로 받는다", () => {
  assert.equal(parseEventTime("2026-12-15T10:00:00.123000+09:00")?.toISOString(), "2026-12-15T01:00:00.123Z");
  assert.equal(parseEventTime("2026-12-15T01:00:00Z")?.toISOString(), "2026-12-15T01:00:00.000Z");
  for (const value of [undefined, "invalid", "2026-02-30T13:00:00Z", "2026-12-16T10:00:00"]) {
    assert.equal(parseEventTime(value), null);
  }
});
