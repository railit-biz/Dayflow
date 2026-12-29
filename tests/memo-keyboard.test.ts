import assert from "node:assert/strict";
import test from "node:test";
import { keyboardInsets } from "@/screens/memo/keyboardInsets";

const screen = { top: 0, bottom: 800 };

test("키보드가 떠 있는 채 화면만 밀리면 가려진 전체 높이는 그대로다", () => {
  const seen = [0, 40.5, 120.3, 300].map((offsetTop) =>
    keyboardInsets(screen, { offsetTop, height: 499.6, scale: 1 }));
  assert.deepEqual(seen.map(({ covered }) => covered), [300, 300, 300, 300]);
  assert.deepEqual(seen.map(({ top, bottom }) => top + bottom), [300, 300, 300, 300]);
  assert.deepEqual(seen.map(({ top }) => top), [0, 41, 120, 300]);
});

test("끝에서 튕기며 밀려도 가려진 높이보다 많이 비우지 않는다", () => {
  assert.deepEqual(keyboardInsets(screen, { offsetTop: -30, height: 500, scale: 1 }), { top: 0, bottom: 300, covered: 300 });
  assert.deepEqual(keyboardInsets(screen, { offsetTop: 330, height: 500, scale: 1 }), { top: 300, bottom: 0, covered: 300 });
});

test("키보드가 없거나 손가락으로 확대한 화면은 줄이지 않는다", () => {
  const none = { top: 0, bottom: 0, covered: 0 };
  assert.deepEqual(keyboardInsets(screen, { offsetTop: 0, height: 800, scale: 1 }), none);
  assert.deepEqual(keyboardInsets(screen, { offsetTop: 0, height: 770, scale: 1 }), none);
  assert.deepEqual(keyboardInsets(screen, { offsetTop: 100, height: 400, scale: 2 }), none);
});
