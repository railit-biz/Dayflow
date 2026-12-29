import { createRequire } from "node:module";
import path from "node:path";
import { expect, test, type Page } from "playwright/test";

// 편집기 의존성(TipTap, tiptap-markdown, markdown-it)을 올릴 때 메모가 바뀌거나 사라지지 않는지 본다.
// 실제 RichTextEditor 와 임시 저장소를 묶어 띄우고, 닫았다 다시 여는 과정을 그대로 거친다.
// esbuild 는 tsx 가 쓰는 것을 그대로 쓴다.
const root = path.resolve(__dirname, "..");
const tsx = createRequire(__filename).resolve("tsx/package.json");
const { build } = createRequire(tsx)("esbuild");

interface MemoHarness {
  open(body: string): Promise<void>;
  /** 편집기를 닫고(남은 입력 저장) 저장된 본문을 돌려준다. */
  close(): Promise<string>;
}

const HARNESS = `
  import { createElement } from "react";
  import { createRoot } from "react-dom/client";
  import { configureDataSource, getDataSource, getReadyPromise } from "@/data/source";
  import RichTextEditor from "@/screens/memo/RichTextEditor";
  const host = document.getElementById("host");
  let view, id;
  window.memo = {
    async open(body) {
      configureDataSource({ mode: "mock", userId: null });
      await getReadyPromise();
      const saved = await getDataSource().memos.upsert({
        title: "형식 확인", folder: "personal", tags: [], starred: false, pinned: false, updated: "방금", body,
      });
      id = saved.id;
      view = createRoot(host);
      view.render(createElement(RichTextEditor, { memo: saved }));
    },
    async close() {
      view.unmount();
      await new Promise((done) => setTimeout(done, 50));
      return getDataSource().memos.store.getSnapshot().find((row) => row.id === id).body;
    },
  };
`;

let script = "";
test.beforeAll(async () => {
  const result = await build({
    stdin: { contents: HARNESS, resolveDir: root, loader: "tsx" },
    absWorkingDir: root,
    tsconfig: path.join(root, "tsconfig.json"),
    bundle: true,
    write: false,
    outdir: "memo-format",
    format: "iife",
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" },
    // 오류 전송 SDK 는 서버용 모듈까지 끌고 오므로 빈 모듈로 바꾼다.
    alias: { "@sentry/nextjs": "data:text/javascript,module.exports={}" },
    logLevel: "silent",
  });
  script = result.outputFiles.find((file: { path: string }) => file.path.endsWith(".js")).text;
});

test.beforeEach(async ({ page }) => {
  await page.setContent('<div id="host"></div>');
  await page.addScriptTag({ content: script });
});

const bodyOf = (page: Page) => page.getByLabel("메모 본문");
const open = async (page: Page, body: string) => {
  await page.evaluate((value) => (window as unknown as { memo: MemoHarness }).memo.open(value), body);
  await expect(bodyOf(page)).toBeVisible();
};
const close = (page: Page) => page.evaluate(() => (window as unknown as { memo: MemoHarness }).memo.close());
/** 그 글자가 있는 줄 끝에 느낌표를 적어 저장을 일으킨다. 글자는 왼쪽에 있어 줄 가운데를 누르면 커서가 줄 끝에 놓인다. */
const touch = async (page: Page, text: string) => {
  await bodyOf(page).getByText(text, { exact: true }).click();
  await page.keyboard.type("!");
};

test("예전 마크다운 메모는 서식을 지키며 HTML 로 바뀌고 다시 열어도 그대로다", async ({ page }) => {
  await open(page, [
    "# 제목", "", "첫 줄", "둘째 줄", "", "**굵게** *기울임* ~~취소~~ `코드`", "",
    "- [ ] 할 일", "- [x] 끝낸 일", "", "- 목록", "  - 안쪽 목록", "", "1. 하나", "2. 둘", "",
    "> 인용", "", "[링크](https://example.com/a?b=1&c=2)", "", "![그림](https://example.com/a.png)", "",
    "```", "const a = 1 < 2;", "```", "", "끝",
  ].join("\n"));
  await touch(page, "끝");
  const saved = await close(page);
  for (const part of [
    "<h1>제목</h1>", "첫 줄<br>둘째 줄", "<strong>굵게</strong>", "<em>기울임</em>", "<s>취소</s>", "<code>코드</code>",
    'data-type="taskList"', 'data-checked="false"', 'data-checked="true"', "<blockquote><p>인용</p></blockquote>",
    'href="https://example.com/a?b=1&amp;c=2"', 'src="https://example.com/a.png"', "const a = 1 &lt; 2;", "끝!",
  ]) expect(saved).toContain(part);
  expect(saved).toMatch(/<ul[^>]*><li><p>목록<\/p><ul[^>]*><li><p>안쪽 목록<\/p><\/li><\/ul><\/li><\/ul>/);
  expect(saved).toMatch(/<ol[^>]*><li><p>하나<\/p><\/li><li><p>둘<\/p><\/li><\/ol>/);

  await open(page, saved);
  await touch(page, "끝!");
  expect(await close(page)).toBe(saved.replace("끝!", "끝!!"));
});

test("입력한 빈 줄, 체크리스트, 굵은 글씨가 닫았다 열어도 남는다", async ({ page }) => {
  await open(page, "<p></p>");
  await bodyOf(page).click();
  await page.keyboard.type("첫 줄");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await page.keyboard.type("빈 줄 아래 ");
  await page.keyboard.press("ControlOrMeta+b");
  await page.keyboard.type("강조");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "체크리스트" }).click();
  // 서식 버튼은 다음 화면을 그릴 때 본문으로 커서를 돌려준다.
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  await page.keyboard.type("우유 사기");
  await bodyOf(page).getByRole("checkbox").check();
  const saved = await close(page);
  expect(saved).toContain("<p>첫 줄</p><p></p><p>빈 줄 아래 <strong>강조</strong></p>");
  expect(saved).toContain('data-checked="true"');
  expect(saved).toContain("우유 사기");

  await open(page, saved);
  await expect(bodyOf(page).getByRole("checkbox")).toBeChecked();
  await touch(page, "우유 사기");
  expect(await close(page)).toBe(saved.replace("우유 사기", "우유 사기!"));
});

test("붙여넣은 웹 글은 서식만 남기고 스크립트와 파일형 이미지는 들어가지 않는다", async ({ page }) => {
  await open(page, "<p></p>");
  await bodyOf(page).click();
  await bodyOf(page).evaluate((node) => {
    const data = new DataTransfer();
    data.setData("text/html", [
      '<h2 style="color:red" onclick="window.hacked=1">머리말</h2>',
      '<p>본문 <a href="javascript:window.hacked=1">나쁜 링크</a> <a href="https://example.com/ok">좋은 링크</a></p>',
      '<script>window.hacked=1</script><img src="x" onerror="window.hacked=1">',
      '<img src="data:image/png;base64,iVBORw0KGgo=">',
    ].join(""));
    data.setData("text/plain", "머리말");
    node.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  });
  await expect(bodyOf(page).getByText("머리말")).toBeVisible();
  const saved = await close(page);
  expect(saved).toContain("<h2>머리말</h2>");
  expect(saved).toContain('href="https://example.com/ok"');
  expect(saved).not.toMatch(/javascript:|onclick|onerror|<script|style=|data:image/);
  expect(await page.evaluate(() => (window as unknown as { hacked?: number }).hacked)).toBeUndefined();
});
