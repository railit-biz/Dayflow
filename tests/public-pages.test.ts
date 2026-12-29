import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { before, test } from "node:test";
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AUTH_TEXT } from "@/screens/auth/authText";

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
  agree = await import("@/screens/auth/AgreeCheck");
  sent = await import("@/screens/auth/SignupSent");
  forms = await import("@/screens/auth/useAuthForms");
});

test("가입 화면은 걸리는 시간을 약속하지 않는다", () => {
  assert.doesNotMatch(AUTH_TEXT.ko.signupSub, /\d+초|니다/);
  assert.doesNotMatch(AUTH_TEXT.en.signupSub, /\d+ seconds/);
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
