import assert from "node:assert/strict";
import test from "node:test";
import { createMemoDraft, memoExcerpt, memoPlainText } from "@/data/memos";

test("예전 마크다운 메모의 미리보기에 서식 기호를 남기지 않는다", () => {
  const body = [
    "# 회의 정리 #",
    "",
    "3단 구조로 **간소화**한다:",
    "1. **P**rimitive — *원시* 값",
    "- [ ] 피그마 `변수` 정리",
    "- [x] ~~라이트~~ 토큰",
    "> \"토큰은 약속이다.\"",
    "---",
    "![표](https://example.com/a.png) [문서](https://example.com/b) <https://example.com/c>",
  ].join("\n");
  assert.equal(
    memoPlainText(body),
    "회의 정리 3단 구조로 간소화한다: 1. Primitive — 원시 값 피그마 변수 정리 라이트 토큰 \"토큰은 약속이다.\" 표 문서 https://example.com/c",
  );
});

test("서식이 아닌 기호와 코드 블록 안의 글자는 그대로 둔다", () => {
  assert.equal(memoPlainText("5 * 3 * 2 = 30, snake_case_name, C# 책 #태그"), "5 * 3 * 2 = 30, snake_case_name, C# 책 #태그");
  assert.equal(memoPlainText("1 < 2 이고 3 > 2, \\*별표\\*"), "1 < 2 이고 3 > 2, *별표*");
  assert.equal(memoPlainText("첫 줄\\\n\\<div\\> __굵게__ _기울임_ _둘_"), "첫 줄 <div> 굵게 기울임 둘");
  assert.equal(memoPlainText("```sh\n# 설치 **필수**\n```\n끝"), "# 설치 **필수** 끝");
});

test("HTML 로 저장한 메모는 글자만 뽑고 사용자가 적은 기호를 지우지 않는다", () => {
  assert.equal(memoPlainText("<p># 번호 *별* - 끝</p><p>다음</p>"), "# 번호 *별* - 끝 다음");
  assert.equal(memoPlainText("<p><strong>S</strong>ituation &amp;lt; a &lt; b</p>"), "Situation &lt; a < b");
  assert.equal(memoPlainText(null), "");
});

test("새 메모는 제목을 본문에 한 번 더 넣지 않는다", () => {
  const draft = createMemoDraft();
  assert.equal(draft.title, "제목 없는 메모");
  assert.equal(draft.body, "");
  assert.equal(memoExcerpt(draft), "");
});
