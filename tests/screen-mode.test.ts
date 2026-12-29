import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { MOBILE_QUERY } from "@/lib/useMediaQuery";

interface Device {
  /** 창 크기 (키보드가 뜨면 줄어든다) */
  view: [number, number];
  /** 기기 크기 */
  device: [number, number];
  touch: boolean;
}

// MOBILE_QUERY 에 쓰는 조건만 해석한다. 모르는 조건이 들어오면 실패한다.
function isMobile({ view, device, touch }: Device): boolean {
  return MOBILE_QUERY.split(", ").some((query) =>
    query.split(" and ").every((part) => {
      const [, name, value] = /^\(([\w-]+): (\w+)\)$/.exec(part) ?? assert.fail(part);
      switch (name) {
        case "max-width": return view[0] <= parseInt(value);
        case "max-device-width": return device[0] <= parseInt(value);
        case "max-device-height": return device[1] <= parseInt(value);
        case "orientation": return value === (view[0] > view[1] ? "landscape" : "portrait");
        case "pointer": return touch === (value === "coarse");
        default: return assert.fail(part);
      }
    }),
  );
}

test("터치 폰은 가로로 돌려도 모바일 화면을 유지한다", () => {
  assert.equal(isMobile({ view: [390, 844], device: [390, 844], touch: true }), true);
  // 안드로이드: 기기 크기도 함께 돌아간다. 키보드가 떠도 그대로다.
  assert.equal(isMobile({ view: [915, 412], device: [915, 412], touch: true }), true);
  assert.equal(isMobile({ view: [915, 180], device: [915, 412], touch: true }), true);
  // iOS: 기기 크기는 세로 기준으로 고정이다.
  assert.equal(isMobile({ view: [956, 440], device: [440, 956], touch: true }), true);
});

test("데스크톱 창 크기 조절과 태블릿은 폭 768px 기준을 그대로 쓴다", () => {
  assert.equal(isMobile({ view: [768, 900], device: [1440, 900], touch: false }), true);
  assert.equal(isMobile({ view: [769, 900], device: [1440, 900], touch: false }), false);
  assert.equal(isMobile({ view: [844, 390], device: [1440, 900], touch: false }), false);
  assert.equal(isMobile({ view: [1133, 744], device: [744, 1133], touch: true }), false);
  // 가로로 든 태블릿에서 키보드가 떠 창 높이만 줄어든 경우
  assert.equal(isMobile({ view: [1280, 380], device: [1280, 800], touch: true }), false);
});

test("인증 화면 뼈대의 CSS 도 같은 모바일 조건을 쓴다", () => {
  const css = readFileSync("app/(auth)/AuthSkeleton.module.css", "utf8");
  assert.ok(css.includes(`@media ${MOBILE_QUERY} {`));
});
