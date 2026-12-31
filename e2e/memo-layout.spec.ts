import { expect, test } from "playwright/test";

test("메모 편집기는 중간 폭에서도 본문과 긴 태그의 삭제 버튼을 표시한다", async ({ page }) => {
  await page.goto("/dashboard/memo?id=2");
  const editor = page.getByRole("region", { name: "메모 편집", exact: true });
  await expect(editor.getByLabel("메모 제목")).toHaveValue("이번 분기 회고");
  const tag = "longtag".repeat(15);
  await editor.getByRole("button", { name: "태그", exact: true }).click();
  const input = editor.getByLabel("새 태그");
  await input.fill(tag);
  await input.press("Enter");
  const remove = editor.getByRole("button", { name: tag + " 태그 빼기" });
  await expect(remove).toBeVisible();
  for (const width of [1440, 1281, 1120, 1101, 1024, 790]) {
    await page.setViewportSize({ width, height: 900 });
    const rect = await editor.boundingBox();
    expect(rect?.width, String(width)).toBeGreaterThanOrEqual(440);
    expect(await remove.evaluate((button) => {
      const section = button.closest("section")!.getBoundingClientRect();
      const target = button.getBoundingClientRect();
      return target.left >= section.left && target.right <= section.right;
    }), String(width)).toBe(true);
  }
  await remove.click();
  await expect(remove).toHaveCount(0);
});

test("맨 아래 메모를 고정해도 문서 전체에 빈 스크롤이 생기지 않는다", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 720 });
  await page.goto("/dashboard/memo?id=2");
  const editor = page.getByRole("region", { name: "메모 편집", exact: true });
  const title = editor.getByLabel("메모 제목");
  await expect(title).toHaveValue("이번 분기 회고");
  const list = page.getByRole("region", { name: "메모 목록" });
  const rows = list.getByRole("listitem");
  const seeds = await rows.count();
  for (let added = 1; added <= 15; added += 1) {
    await page.getByRole("button", { name: "새 메모", exact: true }).click();
    await expect(rows).toHaveCount(seeds + added);
  }
  await expect(title).toHaveValue("");
  // 고정한 메모는 최근순에서 맨 위로 오므로, 가나다순의 마지막에 오는 제목을 쓴다.
  await title.fill("힣 맨 아래 메모");
  await title.press("Tab");
  await list.getByRole("group", { name: "정렬" }).getByRole("button", { name: "가나다", exact: true }).click();
  const last = rows.last();
  await expect(last).toContainText("힣 맨 아래 메모");

  const documentHeight = () => page.evaluate(() => document.documentElement.scrollHeight);
  const before = await documentHeight();
  // 목록이 문서보다 길어야 마지막 줄에서 새어 나온 높이가 드러난다.
  expect(await last.evaluate((row) => row.parentElement!.scrollHeight)).toBeGreaterThan(before);

  await editor.getByRole("button", { name: "고정", exact: true }).click();
  await expect(last).toContainText("고정됨");
  await last.evaluate((row) => { row.parentElement!.scrollTop = 0; });
  expect(await documentHeight()).toBe(before);
});

test.describe("작은 폰", () => {
  test.use({ viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true });

  test("메모 서식 줄은 버튼이 더 있음을 표시하고 끝까지 밀면 표시를 감춘다", async ({ page }) => {
    await page.goto("/dashboard/memo?id=1");
    const tools = page.getByRole("dialog", { name: "메모 편집", exact: true })
      .getByRole("toolbar", { name: "서식", exact: true });
    const more = tools.locator("xpath=following-sibling::*[1]");
    await expect(more).toBeVisible();
    await tools.evaluate((element) => { element.scrollLeft = element.scrollWidth; });
    await expect(more).toBeHidden();
    await expect(tools.getByRole("button", { name: "링크", exact: true })).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  });

  test("새 메모는 제목이 비어 있고 폴더와 편집 시각이 한 줄, 태그 추가가 다음 줄에 있다", async ({ page }) => {
    await page.goto("/dashboard/memo");
    await page.getByRole("button", { name: "새 메모", exact: true }).tap();
    const memo = page.getByRole("dialog", { name: "메모 편집", exact: true });
    const title = memo.getByLabel("메모 제목");
    await expect(title).toHaveValue("");
    await expect(title).toHaveAttribute("placeholder", "제목을 입력하세요…");
    const folder = (await memo.getByLabel("폴더", { exact: true }).boundingBox())!;
    const updated = (await memo.getByText(/^최종 편집/).boundingBox())!;
    const tag = (await memo.getByRole("button", { name: "태그", exact: true }).boundingBox())!;
    expect(Math.abs(folder.y + folder.height / 2 - (updated.y + updated.height / 2))).toBeLessThanOrEqual(1);
    expect(updated.x).toBeGreaterThanOrEqual(folder.x + folder.width);
    expect(tag.y).toBeGreaterThanOrEqual(folder.y + folder.height);
    await memo.getByRole("button", { name: "뒤로", exact: true }).tap();
    await expect(page.getByRole("main").getByRole("button", { name: /제목 없음/ })).toBeVisible();
  });
});
