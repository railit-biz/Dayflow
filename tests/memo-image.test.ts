import assert from "node:assert/strict";
import test from "node:test";
import { memoImageUrl } from "@/screens/memo/memoImage";

test("메모 이미지는 http 와 https 주소만 받는다", () => {
  assert.equal(memoImageUrl(" https://example.com/a.png "), "https://example.com/a.png");
  assert.equal(memoImageUrl("HTTP://example.com/a.png"), "http://example.com/a.png");
  for (const src of ["data:image/png;base64,AAAA", " DATA:image/png;base64,AAAA", "javascript:alert(1)", "blob:https://example.com/1", "example.com/a.png", "/a.png", "https://"]) {
    assert.equal(memoImageUrl(src), null, src);
  }
});
