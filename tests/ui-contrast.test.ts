import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import postcss from "postcss";

const sheet = postcss.parse(readFileSync("src/styles/styles.css", "utf8"));

function luminance(hex: string) {
  assert.match(hex, /^#[\da-f]{6}$/i);
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function themeTokens(theme: string) {
  const tokens = new Map<string, string>();
  sheet.walkRules((rule) => {
    if (!rule.selectors.includes(theme)) return;
    rule.walkDecls(/^--/, ({ prop, value }) => { tokens.set(prop, value); });
  });
  return tokens;
}

function contrast(a: string | undefined, b: string | undefined) {
  const [high, low] = [luminance(a ?? ""), luminance(b ?? "")].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

for (const theme of [":root", "body.dark"]) {
  test(`${theme} 본문과 상태 색상 및 입력 경계의 대비를 유지한다`, () => {
    const tokens = themeTokens(theme);
    for (const background of ["--paper", "--surface", "--sunken"]) {
      for (const foreground of ["--ink", "--ink-2", "--ink-3", "--alert", "--success", "--warning", "--control-line"]) {
        const ratio = contrast(tokens.get(background), tokens.get(foreground));
        const minimum = foreground === "--control-line" ? 3 : 4.5;
        assert.ok(ratio >= minimum, `${foreground} / ${background} 대비 ${ratio.toFixed(2)} < ${minimum}`);
      }
    }
  });
}

test("일정 분류 점은 카드 위에서 구분되고, 옅은 두 색은 어두운 글자를 올릴 수 있다", () => {
  const light = themeTokens(":root");
  const dark = new Map([...light, ...themeTokens("body.dark")]);
  for (const tokens of [light, dark]) {
    for (const name of ["--cat-work", "--cat-money", "--cat-etc"]) {
      for (const background of ["--paper", "--surface", "--sunken"]) {
        const ratio = contrast(tokens.get(name), tokens.get(background));
        assert.ok(ratio >= 3, `${name} / ${background} 대비 ${ratio.toFixed(2)}`);
      }
    }
    // 개인·운동은 밝은 바탕에서 대비가 낮아 점으로만 쓰고 이름을 함께 적는다. 바탕으로 쓸 때의 글자만 확인한다.
    for (const name of ["--cat-me", "--cat-body"]) assert.ok(contrast(tokens.get(name), tokens.get("--on-highlight")) >= 4.5, name);
  }
  for (const name of ["--cat-me", "--cat-body"]) assert.ok(contrast(dark.get(name), dark.get("--surface")) >= 3, name);
});

test("켜진 스위치의 손잡이는 라이트와 다크에서 모두 보인다", () => {
  const light = themeTokens(":root");
  const dark = themeTokens("body.dark");
  assert.ok(contrast(light.get("--yellow"), light.get("--ink")) >= 3);
  assert.ok(contrast(dark.get("--on-ink"), dark.get("--ink")) >= 3);
  assert.ok(contrast(light.get("--ink-3"), light.get("--sunken")) >= 3);
  assert.ok(contrast(dark.get("--ink-3"), dark.get("--sunken")) >= 3);
});

test("어두운 구역은 다크 모드와 같은 색과 별칭을 쓴다", () => {
  assert.deepEqual(themeTokens('[data-theme="dark"]').get("--surface"), themeTokens("body.dark").get("--surface"));
  assert.equal(themeTokens('[data-theme="dark"]').get("--card"), "var(--surface)");
});

test("스위치와 입력칸, 폴더 선택의 경계는 대비를 확인한 --control-line 을 쓴다", () => {
  const controls: Array<[string, string, string]> = [
    ["src/components/ui/Switch.module.css", ".switch", "border"],
    ["src/screens/settings/SettingsPage.module.css", ".setInput", "border"],
    ["src/screens/settings/SettingsPage.module.css", ".search", "border"],
    ["src/screens/memo/MemoEditor.module.css", ".folderSelect select", "border"],
    ["src/screens/memo/MemoEditor.module.css", ".tagAdd", "border"],
  ];
  for (const [file, selector, prop] of controls) {
    const values: string[] = [];
    postcss.parse(readFileSync(file, "utf8")).walkRules((rule) => {
      if (rule.selector === selector) rule.walkDecls(prop, ({ value }) => { values.push(value); });
    });
    assert.match(values.join(" "), /var\(--control-line\)/, `${file} ${selector}`);
  }
});
