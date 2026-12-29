import assert from "node:assert/strict";
import test from "node:test";
import { SUB_CATEGORY_OPTIONS } from "@/data/subscriptions";
import { initialTone } from "@/screens/mobile/screens/subscriptionTone";

const TEXT = { onLight: "#000000", onDark: "#ffffff" };

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

test("구독 머리글자는 검은 글자와 흰 글자 중 대비가 높은 쪽을 쓴다", () => {
  for (const color of [...SUB_CATEGORY_OPTIONS.map((option) => option.color), "#000000", "#1a1a1a"]) {
    const tone = initialTone(color);
    assert.ok(tone !== "onInk");
    const best = Math.max(contrast(color, TEXT.onLight), contrast(color, TEXT.onDark));
    assert.equal(contrast(color, TEXT[tone]), best, color);
    assert.ok(best >= 4.5, `${color} 대비 ${best.toFixed(2)}`);
  }
  assert.equal(initialTone("var(--ink-soft)"), "onInk");
});
