import { expect, test, type Page } from "playwright/test";

const noOverflow = (page: Page) =>
  page.getByRole("main").evaluate((el) => el.scrollWidth <= el.clientWidth + 1);

/** 거래 보기. PC 는 주소로 가는 링크, 모바일은 칩 버튼이다. */
const openView = (page: Page, mobile: boolean, name: string) =>
  page.getByRole("navigation", { name: "거래 보기", exact: true })
    .getByRole(mobile ? "button" : "link", { name, exact: true }).click();

/** 모바일의 Pro 안내 줄은 요금 안내 시트를 연다. */
async function expectProSheet(page: Page, row: RegExp) {
  await page.getByRole("button", { name: row }).click();
  const sheet = page.getByRole("dialog", { name: "Dayflow Pro", exact: true });
  await expect(sheet).toBeVisible();
  await sheet.getByRole("button", { name: "닫기", exact: true }).click();
  await expect(sheet).toBeHidden();
}

for (const mobile of [false, true]) {
  test(`${mobile ? "모바일" : "PC"} 반복 거래·분류별 예산·플랜 안내`, async ({ page }) => {
    if (mobile) await page.setViewportSize({ width: 360, height: 800 });
    await page.clock.setFixedTime(new Date("2026-12-21T09:00:00+09:00"));
    await page.goto("/dashboard/txns");
    await openView(page, mobile, "반복 · 자동 분류");
    const repeat = page.getByRole("region", { name: "반복 거래", exact: true });
    // 모바일은 추가 버튼을 눌러야 폼이 열린다.
    if (mobile) {
      await repeat.getByRole("button", { name: "반복 거래 추가", exact: true }).click();
      await expect(repeat.getByLabel("거래명")).toBeFocused();
    }
    await repeat.getByLabel("거래명").fill("반복테스트");
    await repeat.getByRole("textbox", { name: "금액", exact: true }).fill("32000");
    await repeat.getByRole("button", { name: "반복 등록", exact: true }).click();
    const saved = mobile
      ? repeat.getByRole("list", { name: "반복 거래 목록", exact: true }).getByRole("listitem").filter({ hasText: "반복테스트" })
      : repeat.getByRole("table", { name: "반복 거래" }).getByRole("row", { name: /반복테스트/ });
    await expect(saved).toContainText("2027.01.21");
    expect(await noOverflow(page)).toBe(true);

    await openView(page, mobile, "예산");
    const form = mobile
      ? page.getByRole("form", { name: "새 예산", exact: true })
      : page.getByRole("region", { name: "예산 추가", exact: true });
    const amount = form.getByRole("textbox", { name: "금액", exact: true });
    const budgets = page.getByRole("list", { name: "분류별 예산", exact: true }).getByRole("listitem");
    for (const [index, category] of ["식비", "쇼핑", "주거"].entries()) {
      if (mobile) {
        await expect(form).toHaveCount(0);
        await page.getByRole("button", { name: "예산 추가", exact: true }).click();
      }
      await expect(amount).toHaveValue("");
      await form.getByLabel("거래 분류").selectOption(category);
      await amount.fill("100");
      await form.getByRole("button", { name: "예산 추가", exact: true }).click();
      await expect(budgets).toHaveCount(index + 1);
    }
    await expect(page.getByText(/무료 한도에 도달했어요/)).toBeVisible();
    await expect(page.getByRole("button", { name: "예산 추가", exact: true })).toHaveCount(0);
    await expect(page.getByRole("status").filter({ hasText: "이번 달 예산 초과" })).toBeVisible();
    if (mobile) await expectProSheet(page, /^예산 더 추가하기/);
    await page.getByRole("button", { name: "식비 금액 수정", exact: true }).click();
    await page.getByLabel("식비 새 금액").fill("888888");
    await page.getByRole("button", { name: "금액 저장", exact: true }).click();
    await expect(budgets.filter({ hasText: "식비" })).toContainText("예산 ₩888,888");
    await page.getByRole("button", { name: "주거 예산 삭제", exact: true }).click();
    await page.getByRole("button", { name: mobile ? "주거 예산 삭제 확정" : "주거 삭제 확정", exact: true }).click();
    await expect(budgets).toHaveCount(2);
    await expect(page.getByRole("button", { name: "예산 추가", exact: true })).toBeVisible();
    expect(await noOverflow(page)).toBe(true);

    await openView(page, mobile, "분석");
    if (mobile) {
      await expect(page.getByRole("list", { name: "Pro 분석", exact: true }).getByText(/한 해의 월별 수입·지출/)).toBeVisible();
      await expectProSheet(page, /^연간 분석/);
    } else {
      await expect(page.getByRole("region", { name: "더 깊은 분석", exact: true }).getByText(/Pro에서는 한 해/)).toBeVisible();
    }
  });
}
