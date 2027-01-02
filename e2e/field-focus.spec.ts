import { expect, test, type Page } from "playwright/test";

// 글을 쓰는 칸에 커서를 두면 굵은 네모를 그리지 않는다. 버튼·체크박스·슬라이더의 키보드 표시는 그대로 둔다.
const FIELDS = "input:not([type=checkbox], [type=radio], [type=range], [type=file]), textarea, select, [contenteditable=true]";

async function boxed(page: Page) {
  const fields = page.locator(FIELDS).filter({ visible: true });
  const seen: string[] = [];
  const bad: string[] = [];
  for (const field of await fields.all()) {
    if (!await field.isEnabled()) continue;
    await field.focus();
    const { name, outline } = await field.evaluate((el) => {
      const css = getComputedStyle(el);
      const clear = css.outlineStyle === "none" || css.outlineWidth === "0px" || /, 0\)$/.test(css.outlineColor);
      return {
        name: el.getAttribute("aria-label") ?? (el as HTMLInputElement).labels?.[0]?.textContent ?? el.outerHTML.slice(0, 80),
        outline: clear ? null : css.outline,
      };
    });
    seen.push(name);
    if (outline) bad.push(`${name}: ${outline}`);
  }
  return { seen, bad };
}

const check = async (page: Page, where: string, least = 1) => {
  const { seen, bad } = await boxed(page);
  expect(seen.length, `${where}의 입력칸`).toBeGreaterThanOrEqual(least);
  expect(bad, where).toEqual([]);
};

for (const [size, viewport] of [["PC", { width: 1440, height: 960 }], ["모바일", { width: 390, height: 844 }]] as const) {
  test(`${size}에서 글을 쓰는 칸에 굵은 테두리가 나오지 않는다`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const pc = size === "PC";
    const open = async (path: string, button?: string) => {
      await page.goto(path);
      await expect(page.getByRole("button").first()).toBeVisible();
      if (button) {
        await page.getByRole("button", { name: button, exact: true }).first().click();
        await expect(page.getByRole("dialog").first()).toBeVisible();
      }
    };
    for (const path of ["/login", "/signup", "/forgot", "/dashboard/salary", "/dashboard/loan"]) {
      await open(path);
      await expect(page.locator(FIELDS).filter({ visible: true }).first()).toBeVisible();
      await check(page, path);
    }
    await open("/dashboard");
    await expect(page.getByRole("textbox").first()).toBeVisible();
    await check(page, "홈", pc ? 6 : 1);
    await open("/dashboard/memo?id=2");
    await expect(page.getByLabel("메모 본문", { exact: true })).toBeVisible();
    await check(page, "메모", 3);
    await open("/dashboard/calendar", pc ? "이 날에 일정 추가" : "일정 추가");
    await check(page, "일정 추가", 2);
    await open("/dashboard/subs", "구독 추가");
    await check(page, "구독 추가", 3);
    await open("/dashboard/txns?tab=budget");
    await check(page, "예산", 0);
    if (pc) {
      await open("/dashboard/txns", "기록 추가");
      await check(page, "거래 추가");
      await open("/dashboard/settings?tab=profile");
      await check(page, "설정");
    }
  });
}
