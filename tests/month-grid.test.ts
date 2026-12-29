import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import postcss from "postcss";
import { toLocalYmd } from "@/lib/date";
import { monthGrid } from "@/screens/calendar/monthGrid";

test("월 달력은 그 달이 걸친 주만 그린다", () => {
  const weeks = (y: number, m: number) => monthGrid(y, m - 1).length / 7;
  assert.equal(weeks(2026, 2), 4); // 일요일에 시작하는 28일
  assert.equal(weeks(2026, 12), 5);
  assert.equal(weeks(2026, 8), 6); // 토요일에 시작하는 31일
});

test("앞뒤 달 칸은 이어지는 날짜로 채우고 이번 달과 구분한다", () => {
  const cells = monthGrid(2026, 11);
  assert.deepEqual([toLocalYmd(cells[0].date), cells[0].muted], ["2026-11-29", true]);
  assert.deepEqual([toLocalYmd(cells[2].date), cells[2].muted], ["2026-12-01", false]);
  assert.deepEqual([toLocalYmd(cells[34].date), cells[34].muted], ["2027-01-02", true]);
  assert.equal(cells.filter((c) => !c.muted).length, 31);
});

// ---- 오늘 칸 글자 대비 ----
type Rgb = [number, number, number];
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const mix = (a: Rgb, b: Rgb, ratio: number) => a.map((v, i) => v * ratio + b[i] * (1 - ratio)) as Rgb;
const luminance = (color: Rgb) => {
  const [r, g, b] = color.map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: Rgb, b: Rgb) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

test("오늘 칸과 앞뒤 달의 날짜, '+n개' 는 라이트·다크와 모든 포인트 컬러에서 4.5:1 을 넘는다", () => {
  const styles = postcss.parse(readFileSync("src/styles/styles.css", "utf8"));
  const page = postcss.parse(readFileSync("src/screens/calendar/CalendarPage.module.css", "utf8"));
  const read = (root: postcss.Root, selector: string, prop: string | RegExp) => {
    const found = new Map<string, string>();
    root.walkRules((rule) => {
      if (rule.selector === selector) rule.walkDecls(prop, (d) => { found.set(d.prop, d.value); });
    });
    return found;
  };
  const light = read(styles, ":root", /^--/);
  const color = (tokens: Map<string, string>, name: string) => rgb(tokens.get(name) ?? "");
  const ratio = (selector: string) => {
    const value = read(page, selector, "background").get("background") ?? "";
    return Number(value.match(/--highlight\) (\d+)%/)?.[1]) / 100;
  };
  const more = read(page, ".today .bigEventMore", "color").get("color")?.match(/--[\w-]+/)?.[0] ?? "--ink-3";
  assert.equal(read(page, ".bigCell.muted .bigCellNum", "opacity").size, 0);
  const mini = postcss.parse(readFileSync("src/screens/home/MiniCalendar.module.css", "utf8"));
  assert.equal(read(mini, ".calDay.muted", "opacity").size, 0);
  assert.equal(read(mini, ".calDay.muted", "color").get("color"), "var(--ink-3)");

  for (const [theme, tokens, selector] of [
    ["라이트", light, ".bigCell.today"],
    ["다크", new Map([...light, ...read(styles, "body.dark", /^--/)]), ":global(body.dark) .bigCell.today"],
  ] as const) {
    for (const background of ["--paper", "--surface"]) {
      assert.ok(contrast(color(tokens, "--ink-3"), color(tokens, background)) >= 4.5, `${theme} ${background}`);
    }
    for (const accent of ["#ffe27a", "#ffb38a", "#b9e7c9", "#d4c1f0"]) {
      const cell = mix(rgb(accent), color(tokens, "--surface"), ratio(selector));
      for (const text of ["--ink", "--alert", "--income", more]) {
        const value = contrast(color(tokens, text), cell);
        assert.ok(value >= 4.5, `${theme} ${accent} ${text} ${value.toFixed(2)}`);
      }
    }
  }
});
