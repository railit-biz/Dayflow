import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { LEGAL_INFO, LEGAL_LABEL, missingLegalInfo } from "@/lib/legal";

test("비어 있거나 공백뿐인 운영자 정보는 빠진 항목으로 알린다", () => {
  const full = Object.fromEntries(Object.keys(LEGAL_LABEL).map((key) => [key, "값"])) as unknown as typeof LEGAL_INFO;
  assert.deepEqual(missingLegalInfo(full), []);
  assert.deepEqual(missingLegalInfo({ ...full, email: " ", effectiveDate: null }), ["문의 메일", "시행일"]);
});

test("오류 수집을 켠 배포의 처리방침은 Sentry 로 보내지 않는 이메일을 적지 않는다", async () => {
  process.env.NEXT_PUBLIC_SENTRY_DSN = "https://key@sentry.invalid/1";
  createRequire(import.meta.url).extensions[".css"] = (module) => { module.exports = {}; };
  const { default: PrivacyPage } = await import("../app/privacy/page");
  const html = renderToStaticMarkup(createElement(PrivacyPage));
  const items = (html.match(/<dt>.*?<\/dd>/g) ?? []).filter((item) => /오류|Sentry/.test(item));
  assert.ok(items.some((item) => item.includes("회원 번호")));
  for (const item of items) assert.doesNotMatch(item, /이메일/);
});
