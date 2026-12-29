import { test, expect, type Page } from "playwright/test";

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  timezoneId: "Asia/Seoul",
});

test("모바일 탭과 메뉴는 새로고침과 브라우저 방문 기록에 맞춰 열린다", async ({ page }) => {
  await page.goto("/dashboard/calendar");
  const tabs = page.getByRole("navigation", { name: "탭", exact: true });
  const calendarTab = tabs.getByRole("button", { name: "캘린더", exact: true });
  await expect(calendarTab).toHaveAttribute("aria-current", "page");
  await page.reload();
  await expect(calendarTab).toHaveAttribute("aria-current", "page");

  await page.getByRole("button", { name: /^내 메뉴/ }).tap();
  await expect(page).toHaveURL(/\/dashboard\/calendar\?mobile=menu$/);
  await expect(page.getByRole("heading", { name: "내 메뉴", exact: true })).toBeVisible();

  await page.getByRole("button", { name: /테마 · 모양/ }).tap();
  await expect(page).toHaveURL(/\/dashboard\/settings\?tab=appearance$/);
  await expect(page.getByRole("heading", { name: "테마 · 모양", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "뒤로", exact: true }).tap();
  await expect(page).toHaveURL(/\/dashboard\/calendar\?mobile=menu$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/dashboard\/calendar$/);
  await expect(calendarTab).toHaveAttribute("aria-current", "page");
  await page.goForward();
  await expect(page.getByRole("heading", { name: "내 메뉴", exact: true })).toBeVisible();

  const ledgerTab = tabs.getByRole("button", { name: "거래", exact: true });
  await ledgerTab.tap();
  await expect(page).toHaveURL(/\/dashboard\/txns$/);
  await expect(ledgerTab).toHaveAttribute("aria-current", "page");
});

test("모바일 메모 링크로 열고 제목과 본문을 저장할 수 있다", async ({ page }) => {
  const seedTitle = "디자인 시스템 v2 — 컬러 토큰 정리";
  const newTitle = "모바일에서 고친 메모";
  const newBody = "목록으로 돌아가기 전에 바꾼 본문입니다.";

  await page.goto("/dashboard/memo?id=1");
  const memo = page.getByRole("dialog", { name: "메모 편집" });
  const title = memo.getByRole("textbox", { name: "메모 제목" });
  const body = memo.getByLabel("메모 본문");
  await expect(title).toHaveValue(seedTitle);
  await expect(body).toContainText("토큰 구조");
  await page.reload();
  await expect(title).toHaveValue(seedTitle);

  await memo.getByRole("button", { name: "뒤로", exact: true }).tap();
  await expect(page).toHaveURL(/\/dashboard\/memo$/);
  await page.getByRole("button", { name: /디자인 시스템 v2/ }).tap();
  await expect(page).toHaveURL(/\/dashboard\/memo\?id=1$/);
  await expect(title).toHaveValue(seedTitle);

  await title.fill(newTitle);
  // 편집기는 포커스를 받은 뒤 선택 영역을 맞춘다. 사람처럼 누르고, 전체 선택하고, 쓴다.
  await body.tap();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type(newBody);
  await memo.getByRole("button", { name: "뒤로", exact: true }).tap();
  await expect(page).toHaveURL(/\/dashboard\/memo$/);
  await page.getByRole("button", { name: /모바일에서 고친 메모/ }).tap();
  await expect(title).toHaveValue(newTitle);
  await expect(body).toHaveText(newBody);
});

test("모바일 캘린더에서 23시대 일정을 종료 시간 없이 저장할 수 있다", async ({ page }) => {
  await page.goto("/dashboard/calendar");
  const tabs = page.getByRole("navigation", { name: "탭", exact: true });
  await tabs.getByRole("button", { name: "일정 추가", exact: true }).tap();
  const event = page.getByRole("dialog", { name: "새 일정" });
  await event.getByLabel("빠르게 적기").fill("오늘 23:30 모바일 야간 점검");
  await event.getByRole("button", { name: "채우기", exact: true }).tap();
  await expect(event.getByLabel("시작", { exact: true })).toHaveValue("23:30");
  await expect(event.getByLabel("끝", { exact: true })).toHaveValue("");
  await event.getByRole("button", { name: "일정 추가", exact: true }).tap();
  await expect(event).toBeHidden();
  await expect(page.getByRole("button", { name: /모바일 야간 점검/ })).toBeVisible();
});

test("모바일 메모 정보에서 Esc를 누르면 팝오버만 닫히고 정보 버튼으로 돌아온다", async ({ page }) => {
  await page.goto("/dashboard/memo?id=1");
  const memo = page.getByRole("dialog", { name: "메모 편집", exact: true });
  const button = memo.getByRole("button", { name: "메모 정보", exact: true });
  const info = memo.getByRole("dialog", { name: "메모 정보", exact: true });
  await button.tap();
  await expect(info).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(info).toBeHidden();
  await expect(memo).toBeVisible();
  await expect(button).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(memo).toBeHidden();
});

test("키보드가 뜬 채 화면만 밀리면 위쪽을 보던 메모가 커서로 끌려가지 않는다", async ({ page }) => {
  await page.goto("/dashboard/memo?id=1");
  const memo = page.getByRole("dialog", { name: "메모 편집", exact: true });
  const body = memo.getByLabel("메모 본문");
  await expect(body).toContainText("토큰 구조");
  const scroller = memo.locator(":scope > header + div");
  // Playwright 는 실제 키보드를 띄우지 않아 visualViewport 값을 바꿔 흉내 낸다.
  const resize = (height: number, offsetTop: number) => page.evaluate(async (next) => {
    const viewport = window.visualViewport!;
    Object.defineProperties(viewport, {
      height: { configurable: true, value: next.height },
      offsetTop: { configurable: true, value: next.offsetTop },
      pageTop: { configurable: true, get: () => window.scrollY + next.offsetTop },
      scale: { configurable: true, value: 1 },
    });
    viewport.dispatchEvent(new Event("resize"));
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  }, { height, offsetTop });

  // 편집기가 포커스 직후 선택 영역을 되돌리므로 포커스가 자리 잡은 다음 커서를 옮긴다.
  await body.evaluate(async (element) => {
    element.focus({ preventScroll: true });
    await new Promise((resolve) => setTimeout(resolve, 50));
    window.getSelection()!.selectAllChildren(element.lastElementChild!);
    window.getSelection()!.collapseToEnd();
  });
  await scroller.evaluate((element) => { element.scrollTop = 0; });
  await resize(430, 120);
  await expect.poll(() => scroller.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);

  await scroller.evaluate((element) => { element.scrollTop = 0; });
  await resize(430, 60);
  await resize(430, 0);
  expect(await scroller.evaluate((element) => element.scrollTop)).toBe(0);
});

/** 시트가 넣은 방문 기록이 남아 있는지. 남으면 뒤로가기가 한 번 헛돈다. */
const onOverlayEntry = (page: Page) =>
  page.evaluate(() => window.history.state?.dayflowMobileOverlay === true);

test("적던 거래 시트에서 뒤로가기를 누르면 먼저 묻고 시트만 닫는다", async ({ page }) => {
  await page.goto("/dashboard");
  const tabs = page.getByRole("navigation", { name: "탭", exact: true });
  await tabs.getByRole("button", { name: "거래 기록하기", exact: true }).tap();
  const sheet = page.getByRole("dialog", { name: "빠른 기록", exact: true });
  const input = sheet.getByLabel("한 줄 기록", { exact: true });
  await input.fill("적던 커피 4800");

  // 두 번째 뒤로가기도 화면을 떠나지 않고 시트가 받아야 한다.
  for (const accept of [false, false, true]) {
    const asked = page.waitForEvent("dialog");
    const back = page.goBack();
    const dialog = await asked;
    expect(dialog.message()).toBe("저장하지 않은 거래 기록을 지울까요?");
    await (accept ? dialog.accept() : dialog.dismiss());
    await back;
    if (!accept) await expect(input).toHaveValue("적던 커피 4800");
  }

  await expect(sheet).toBeHidden();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(tabs.getByRole("button", { name: "홈", exact: true })).toHaveAttribute("aria-current", "page");
  await expect.poll(() => onOverlayEntry(page)).toBe(false);
});

test("메모 탭의 메모 추가로 연 새 메모는 뒤로가기로 저장하고 목록에 돌아온다", async ({ page }) => {
  await page.goto("/dashboard/memo");
  await page.getByRole("navigation", { name: "탭", exact: true })
    .getByRole("button", { name: "메모 추가", exact: true }).tap();
  const memo = page.getByRole("dialog", { name: "메모 편집", exact: true });
  await memo.getByLabel("메모 본문").fill("뒤로가기 직전에 적은 본문이에요.");
  await memo.getByRole("textbox", { name: "메모 제목" }).fill("뒤로가기로 닫은 메모");

  await page.goBack();
  await expect(memo).toBeHidden();
  await expect(page).toHaveURL(/\/dashboard\/memo$/);
  await expect.poll(() => onOverlayEntry(page)).toBe(false);

  await page.getByRole("button", { name: /뒤로가기로 닫은 메모/ }).tap();
  await expect(memo.getByRole("textbox", { name: "메모 제목" })).toHaveValue("뒤로가기로 닫은 메모");
  await expect(memo.getByLabel("메모 본문")).toHaveText("뒤로가기 직전에 적은 본문이에요.");
});

test("시트를 연 채 화면이 넓어져 PC 화면으로 바뀌면 시트의 방문 기록을 남기지 않는다", async ({ page }) => {
  await page.goto("/dashboard/txns");
  await page.getByRole("navigation", { name: "탭", exact: true })
    .getByRole("button", { name: "거래 기록하기", exact: true }).tap();
  await expect(page.getByRole("dialog", { name: "빠른 기록", exact: true })).toBeVisible();
  await expect.poll(() => onOverlayEntry(page)).toBe(true);

  await page.setViewportSize({ width: 1024, height: 900 });
  await expect(page.getByRole("navigation", { name: "탭", exact: true })).toBeHidden();
  await expect.poll(() => onOverlayEntry(page)).toBe(false);
  await expect(page).toHaveURL(/\/dashboard\/txns$/);
});
