import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { DASHBOARD_TITLES, dashboardTitle, documentTitle } from "@/lib/page-title";

function titleAt(href: string, mobile: boolean) {
  const url = new URL(href, "https://dayflow.test");
  return dashboardTitle(url.pathname, url.searchParams, mobile);
}

test("대시보드 화면마다 탭 제목이 다르다", () => {
  const labels = Object.values(DASHBOARD_TITLES);
  assert.equal(new Set(labels).size, labels.length);
  assert.equal(titleAt("/dashboard", false), "홈");
  assert.equal(titleAt("/dashboard/txns", true), "거래");
  assert.equal(titleAt("/dashboard/cash", false), "대출 이자 계산기");
  assert.equal(titleAt("/dashboard/unknown", false), null);
});

test("쿼리로만 바뀌는 모바일 메뉴와 테마도 제목을 바꾼다", () => {
  assert.equal(titleAt("/dashboard?mobile=menu", true), "내 메뉴");
  assert.equal(titleAt("/dashboard/settings?tab=appearance", true), "테마 · 모양");
  assert.equal(titleAt("/dashboard/settings", true), "환경설정");
  assert.equal(titleAt("/dashboard?mobile=menu", false), "홈");
  assert.equal(titleAt("/dashboard/settings?tab=appearance", false), "환경설정");
});

test("화면에서 바꾸는 제목에도 개발 환경 표시가 붙는다", () => {
  const before = process.env.NEXT_PUBLIC_APP_ENV;
  try {
    process.env.NEXT_PUBLIC_APP_ENV = "development";
    assert.equal(documentTitle("거래"), "[개발] 거래 · Dayflow");
    process.env.NEXT_PUBLIC_APP_ENV = "production";
    assert.equal(documentTitle("거래"), "거래 · Dayflow");
  } finally {
    if (before === undefined) delete process.env.NEXT_PUBLIC_APP_ENV;
    else process.env.NEXT_PUBLIC_APP_ENV = before;
  }
});

test("랜딩과 이동 전용 화면을 뺀 모든 페이지가 제목을 정한다", () => {
  const missing = readdirSync("app", { recursive: true, encoding: "utf8" })
    .filter((file) => file.endsWith("page.tsx") && file !== "page.tsx")
    .filter((file) => {
      const text = readFileSync(join("app", file), "utf8");
      return !/\bredirect\(/.test(text) && !/export const metadata[^;]*\btitle:/.test(text);
    });
  assert.deepEqual(missing, []);
});
