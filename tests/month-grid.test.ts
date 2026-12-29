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

// ---- 날짜 칸과 일정 조각의 글자 대비 ----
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

test("날짜 칸과 칸 안 일정의 글자는 라이트·다크에서 4.5:1 을 넘는다", () => {
  const styles = postcss.parse(readFileSync("src/styles/styles.css", "utf8"));
  const page = postcss.parse(readFileSync("src/screens/calendar/MonthCard.module.css", "utf8"));
  const tokens = (selector: string) => {
    const found = new Map<string, string>();
    styles.walkRules((rule) => {
      if (rule.selectors.includes(selector)) rule.walkDecls(/^--/, (d) => { found.set(d.prop, d.value); });
    });
    return found;
  };
  const decl = (root: postcss.Root, selector: string, prop: string) => {
    let value: string | undefined;
    root.walkRules((rule) => { if (rule.selector === selector) rule.walkDecls(prop, (d) => { value = d.value; }); });
    return value;
  };
  const token = (selector: string, prop: string) => decl(page, selector, prop)?.match(/--[\w-]+/)?.[0] ?? "";

  // 앞뒤 달 날짜를 투명도로 흐리게 하면 대비가 무너진다.
  assert.equal(decl(page, ".muted .num", "opacity"), undefined);
  const mini = postcss.parse(readFileSync("src/screens/home/MiniCalendar.module.css", "utf8"));
  assert.equal(decl(mini, ".calDay.muted", "opacity"), undefined);
  assert.equal(decl(mini, ".calDay.muted", "color"), "var(--ink-3)");

  const share = Number(decl(page, ".event", "background")?.match(/--event-color\) (\d+)%/)?.[1]) / 100;
  assert.ok(share > 0, "일정 조각의 바탕 비율을 읽지 못했어요");
  const light = tokens(":root");
  for (const [theme, map] of [["라이트", light], ["다크", new Map([...light, ...tokens("body.dark")])]] as const) {
    const color = (name: string) => rgb(map.get(name) ?? "");
    const check = (text: string, back: Rgb, where: string) => {
      const value = contrast(color(text), back);
      assert.ok(value >= 4.5, `${theme} ${where} ${text} ${value.toFixed(2)}`);
    };
    check(token(".muted .num", "color"), color(token(".cell.muted", "background")), "앞뒤 달");
    for (const back of ["--surface", token(".cell.selected", "background")]) {
      for (const text of ["--ink", token(".sun", "color"), token(".sat", "color"), token(".more", "color")]) {
        check(text, color(back), back);
      }
    }
    for (const cat of ["--cat-work", "--cat-me", "--cat-body", "--cat-money", "--cat-etc"]) {
      const chip = mix(color(cat), color("--surface"), share);
      for (const text of ["--ink", token(".time", "color")]) check(text, chip, cat);
    }
  }
});
