import { expect, test, type Page } from "playwright/test";

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  contextOptions: { reducedMotion: "reduce" },
});

async function resizeVisualViewport(page: Page, height: number, offsetTop = 0, scale = 1) {
  await page.evaluate(async ({ height, offsetTop, scale }) => {
    const viewport = window.visualViewport!;
    // Playwright's mobile context does not open a native keyboard.
    Object.defineProperties(viewport, {
      height: { configurable: true, value: height },
      offsetTop: { configurable: true, value: offsetTop },
      scale: { configurable: true, value: scale },
    });
    viewport.dispatchEvent(new Event("resize"));
    await new Promise<void>((resolve) => requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve());
    }));
  }, { height, offsetTop, scale });
}

test("키보드가 시트를 가려도 포커스된 메모와 저장 버튼이 보인다", async ({ page }) => {
  await page.goto("/dashboard/calendar");
  const trigger = page.getByRole("navigation", { name: "탭", exact: true })
    .getByRole("button", { name: "일정 추가", exact: true });
  await trigger.focus();
  await trigger.press("Enter");

  const sheet = page.getByRole("dialog", { name: "새 일정", exact: true });
  const memo = sheet.getByLabel("메모", { exact: true });
  const submit = sheet.getByRole("button", { name: "추가하기", exact: true });
  await expect(sheet).toBeFocused();
  await memo.evaluate((element) => element.focus({ preventScroll: true }));
  const viewportHeight = 430;
  const offsetTop = 40;
  await resizeVisualViewport(page, viewportHeight, offsetTop);

  await expect(memo).toBeFocused();
  await expect.poll(async () => {
    const [dialog, fieldVisible, button] = await Promise.all([
      sheet.boundingBox(),
      memo.evaluate((element) => {
        const body = element.closest("form")!.parentElement!.getBoundingClientRect();
        const field = element.getBoundingClientRect();
        return field.top >= body.top && field.bottom <= body.bottom;
      }),
      submit.boundingBox(),
    ]);
    return Boolean(dialog && fieldVisible && button
      && dialog.y >= offsetTop - 1
      && dialog.y + dialog.height <= offsetTop + viewportHeight + 1
      && button.y + button.height <= offsetTop + viewportHeight + 1);
  }).toBe(true);

  await resizeVisualViewport(page, 844);
  await expect(sheet).not.toHaveAttribute("data-keyboard", "");
  await memo.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("확대 제스처만으로 시트가 키보드 높이만큼 줄어들지 않는다", async ({ page }) => {
  await page.goto("/dashboard/calendar");
  await page.getByRole("navigation", { name: "탭", exact: true })
    .getByRole("button", { name: "일정 추가", exact: true }).tap();
  const sheet = page.getByRole("dialog", { name: "새 일정", exact: true });
  await expect(sheet).toBeFocused();
  const before = await sheet.boundingBox();
  await resizeVisualViewport(page, 440, 0, 2);
  await expect(sheet).not.toHaveAttribute("data-keyboard", "");
  await expect.poll(async () => (await sheet.boundingBox())?.height).toBe(before?.height);
});

test("모바일 메모의 서식 줄은 본문을 어디까지 밀어도 키보드 바로 위에 있다", async ({ page }) => {
  await page.goto("/dashboard/memo?id=1");
  const memo = page.getByRole("dialog", { name: "메모 편집", exact: true });
  const body = memo.getByLabel("메모 본문");
  await expect(body).toContainText("토큰 구조");
  const scroller = memo.locator(":scope > header + div");
  const tools = memo.getByRole("toolbar", { name: "서식", exact: true });
  const bold = tools.getByRole("button", { name: "굵게", exact: true });
  /** 보이는 화면의 아래 끝에서 서식 줄의 아래 끝까지. 음수면 키보드에 가린 것이다. */
  const gapBelow = async (visibleBottom: number) => {
    const box = await tools.boundingBox();
    if (!box) throw new Error("서식 줄이 보이지 않아요.");
    return visibleBottom - (box.y + box.height);
  };
  const expectJustAbove = async (visibleBottom: number) => {
    await expect.poll(() => gapBelow(visibleBottom)).toBeGreaterThanOrEqual(-1);
    await expect.poll(() => gapBelow(visibleBottom)).toBeLessThanOrEqual(16);
  };
  await expectJustAbove(844);

  await body.evaluate((element) => element.focus({ preventScroll: true }));
  const viewportHeight = 430;
  const offsetTop = 40;
  await resizeVisualViewport(page, viewportHeight, offsetTop);
  for (const end of [false, true]) {
    await scroller.evaluate((element, end) => { element.scrollTop = end ? element.scrollHeight : 0; }, end);
    await expectJustAbove(offsetTop + viewportHeight);
    // 본문이 서식 줄을 덮지 않아 실제로 누를 수 있다.
    await bold.click({ trial: true });
  }

  await resizeVisualViewport(page, 844);
  await expectJustAbove(844);
});
