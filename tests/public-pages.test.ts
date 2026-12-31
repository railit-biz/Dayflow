import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { before, test } from "node:test";
import postcss from "postcss";
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { priceLabel } from "@/lib/payments/pricing";
import { AUTH_TEXT } from "@/screens/auth/authText";

let landing = "";
let agree: typeof import("@/screens/auth/AgreeCheck");
let sent: typeof import("@/screens/auth/SignupSent");
let forms: typeof import("@/screens/auth/useAuthForms");

const render = <P extends object>(component: ComponentType<P>, props: P) =>
  renderToStaticMarkup(createElement(component, props));

before(async () => {
  // CSS 는 Node 가 읽지 못하고 server-only 는 Next 번들러 밖에서 항상 던져서 둘 다 빈 모듈로 바꾼다.
  const { cache, extensions, resolve } = createRequire(import.meta.url);
  extensions[".css"] = (module) => { module.exports = {}; };
  const id = resolve("server-only");
  cache[id] = { id, filename: id, loaded: true, exports: {} } as NodeJS.Module;
  const { LandingPage } = await import("@/screens/landing/LandingPage");
  landing = render(LandingPage, {});
  agree = await import("@/screens/auth/AgreeCheck");
  sent = await import("@/screens/auth/SignupSent");
  forms = await import("@/screens/auth/useAuthForms");
});

const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const won = (value: string) => Number(value.replace(/\D/g, ""));

test("랜딩과 가입 화면은 절약 비율이나 걸리는 시간을 약속하지 않는다", () => {
  assert.doesNotMatch(text(landing), /\d+\s*%|절약|아꼈|\d+분(이면| 만에)|\d+초/);
  assert.doesNotMatch(AUTH_TEXT.ko.signupSub, /\d+초|니다/);
  assert.doesNotMatch(AUTH_TEXT.en.signupSub, /\d+ seconds/);
});

test("랜딩에 실제로 청구하는 가격과 해지·환불 안내를 적는다", () => {
  const body = text(landing);
  assert.ok(body.includes(priceLabel("month")) && body.includes(priceLabel("year")));
  assert.match(body, /자동으로 결제돼요/);
  assert.match(body, /7일 안에는 환불/);
});

test("랜딩 예시 영수증의 합계는 줄을 긋지 않은 항목의 합과 같다", () => {
  const rows = [...landing.matchAll(/<div class="hm-receipt-row"><span>[^<]*<\/span><span>([\d,]+)<\/span>/g)];
  const total = landing.match(/hm-receipt-total.*?<b>([\d,]+)원/)?.[1] ?? "";
  assert.equal(rows.length, 3);
  assert.equal(rows.reduce((sum, row) => sum + won(row[1]), 0), won(total));
});

test("랜딩은 메뉴와 바닥글을 뺀 내용을 main 하나로 감싼다", () => {
  assert.equal(landing.match(/<main/g)?.length, 1);
  const main = landing.slice(landing.indexOf("<main"), landing.indexOf("</main>"));
  assert.match(main, /<h1/);
  assert.doesNotMatch(main, /<header|<footer/);
});

test("랜딩의 보조 글자색은 모든 종이 바탕에서 대비 4.5 를 넘는다", () => {
  const tokens = new Map<string, string>();
  postcss.parse(readFileSync("src/styles/landing.css", "utf8")).walkRules(".landing-root", (rule) => {
    rule.walkDecls(/^--/, ({ prop, value }) => { tokens.set(prop, value); });
  });
  const luminance = (name: string) => {
    const hex = tokens.get(name) ?? "";
    assert.match(hex, /^#[\da-f]{6}$/i, name);
    const [r, g, b] = [1, 3, 5].map((start) => {
      const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  for (const color of ["--ink-soft", "--ink-mute", "--success", "--red"]) {
    for (const background of ["--bg", "--bg-paper", "--card", "--card-elev"]) {
      const [low, high] = [luminance(color), luminance(background)].sort((a, b) => a - b);
      const ratio = (high + 0.05) / (low + 0.05);
      assert.ok(ratio >= 4.5, `${color} / ${background} 대비 ${ratio.toFixed(2)}`);
    }
  }
});

test("체험 영역과 메뉴 버튼의 누르는 영역은 테두리를 빼고도 44px 이상이다", () => {
  const root = postcss.parse(readFileSync("src/styles/landing.css", "utf8"));
  const px = (selector: string, prop: string) => {
    let value = "0";
    root.walkRules((rule) => {
      const names = rule.selectors.map((name) => name.replace(".landing-root ", ""));
      if (names.includes(selector)) rule.walkDecls(prop, (decl) => { value = decl.value; });
    });
    return parseFloat(value) || 0;
  };
  for (const button of [".qa-check", ".qa-del", ".nav-burger"]) {
    // ::after 의 inset 은 테두리 안쪽을 기준으로 한다.
    const size = px(button, "width") - 2 * px(button, "border") - 2 * px(`${button}::after`, "inset");
    assert.ok(size >= 44, `${button} ${size}px`);
  }
});

test("필수 동의를 빠뜨리면 오류 문구가 체크박스에 연결되고 이름에는 섞이지 않는다", () => {
  const props = { checked: false, onChange: () => {}, children: "약관 동의" };
  const html = render(agree.AgreeCheck, { ...props, error: AUTH_TEXT.ko.agreeRequired });
  const id = html.match(/aria-describedby="([^"]+)"/)?.[1];
  assert.ok(id);
  assert.ok(html.includes(`id="${id}"`));
  assert.match(html, /aria-invalid="true"/);
  assert.match(html.slice(html.indexOf("</label>")), new RegExp(AUTH_TEXT.ko.agreeRequired));
  assert.doesNotMatch(render(agree.AgreeCheck, { ...props, error: null }), /aria-invalid|aria-describedby/);
});

test("가입에서 처음 빠뜨린 칸을 화면 순서대로 고른다", () => {
  const ok = { name: false, email: false, pwd: false, agree: false };
  assert.equal(forms.firstInvalidField(ok), null);
  assert.equal(forms.firstInvalidField({ ...ok, agree: true }), "agree");
  assert.equal(forms.firstInvalidField({ ...ok, agree: true, pwd: true }), "pwd");
  assert.equal(forms.firstInvalidField({ name: true, email: true, pwd: true, agree: true }), "name");
});

test("가입 완료 화면의 재발송 초읽기는 알림 영역 밖에 있다", () => {
  const html = render(sent.SignupSent, {
    t: AUTH_TEXT.ko, email: "user@example.invalid", onResend: () => {}, resending: false,
    resendRemaining: 59, notice: "메일을 다시 보냈어요.", error: null,
  });
  assert.match(html, /<h2[^>]*tabindex="-1"/i);
  assert.deepEqual([...html.matchAll(/<div role="status"[^>]*>(.*?)<\/div>/g)].map((m) => m[1]), ["메일을 다시 보냈어요."]);
  assert.ok(html.includes(AUTH_TEXT.ko.resendIn(59)));
});

test("도구 소개는 없는 품질 조절을 말하지 않고 해요체로 쓴다", async () => {
  for (const path of ["../app/tools/pdf/page", "../app/tools/crop/page"]) {
    const { metadata } = (await import(path)) as { metadata: { description: string } };
    assert.doesNotMatch(metadata.description, /니다/);
    if (path.includes("pdf")) assert.doesNotMatch(metadata.description, /품질/);
  }
});
