import { expect, test, type Page } from "playwright/test";

const noOverflow = (page: Page) =>
  page.getByRole("main").evaluate((el) => el.scrollWidth <= el.clientWidth + 1);

for (const mobile of [false, true]) {
  test(`${mobile ? "모바일" : "PC"} 반복 거래·분류별 예산·플랜 안내`, async ({ page }) => {
    if (mobile) await page.setViewportSize({ width: 360, height: 800 });
    await page.clock.setFixedTime(new Date("2026-12-21T09:00:00+09:00"));
    await page.goto("/dashboard/txns");
    if (mobile) {
      const tools = page.getByRole("region", { name: "거래 관리" });
      await tools.getByRole("button", { name: "반복 거래" }).click();
      await tools.getByLabel("거래명").fill("반복테스트");
      await tools.getByRole("textbox", { name: "금액" }).fill("32000");
      await tools.getByText("반복 등록", { exact: true }).click();
      await expect(tools.getByText(/다음 2027-01-21/)).toBeVisible();
      await tools.getByText("분류별 예산", { exact: true }).click();
      for (const category of ["식비", "쇼핑", "주거"]) {
        await tools.getByLabel("거래 분류").selectOption(category);
        await tools.getByRole("textbox", { name: "금액" }).fill("100");
        await tools.getByText("예산 추가", { exact: true }).click();
      }
      await expect(tools.getByText(/무료 한도/)).toBeVisible();
      await expect(tools.getByText(/이번 달 예산 초과/)).toBeVisible();
      await tools.getByText("금액 수정", { exact: true }).first().click();
      await tools.getByLabel("식비 새 금액").fill("888888");
      await tools.getByText("금액 저장").click();
      await expect(tools.getByText(/식비 · ₩888,888/)).toBeVisible();
      await tools.getByText("삭제", { exact: true }).last().click();
      await tools.getByText("삭제 확정").click();
      await expect(tools.getByText("예산 추가", { exact: true })).toBeVisible();
      expect(await tools.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      await tools.getByRole("button", { name: /연간 분석/ }).click();
      await expect(tools.getByText(/Pro에서는 한 해/)).toBeVisible();
      return;
    }

    const tabs = page.getByRole("navigation", { name: "거래 보기", exact: true });
    await tabs.getByRole("link", { name: "반복 · 자동 분류", exact: true }).click();
    const repeat = page.getByRole("region", { name: "반복 거래", exact: true });
    await repeat.getByLabel("거래명").fill("반복테스트");
    await repeat.getByRole("textbox", { name: "금액", exact: true }).fill("32000");
    await repeat.getByRole("button", { name: "반복 등록", exact: true }).click();
    await expect(repeat.getByRole("table", { name: "반복 거래" }).getByRole("row", { name: /반복테스트/ }))
      .toContainText("2027.01.21");
    expect(await noOverflow(page)).toBe(true);

    await tabs.getByRole("link", { name: "예산", exact: true }).click();
    const form = page.getByRole("region", { name: "예산 추가", exact: true });
    const amount = form.getByRole("textbox", { name: "금액", exact: true });
    const budgets = page.getByRole("list", { name: "분류별 예산", exact: true }).getByRole("listitem");
    for (const [index, category] of ["식비", "쇼핑", "주거"].entries()) {
      await expect(amount).toHaveValue("");
      await form.getByLabel("거래 분류").selectOption(category);
      await amount.fill("100");
      await form.getByRole("button", { name: "예산 추가", exact: true }).click();
      await expect(budgets).toHaveCount(index + 1);
    }
    await expect(page.getByRole("region", { name: "예산 더 추가하기", exact: true }).getByText(/무료 한도/)).toBeVisible();
    await expect(form).toHaveCount(0);
    await expect(page.getByRole("status").filter({ hasText: "이번 달 예산 초과" })).toBeVisible();
    await page.getByRole("button", { name: "식비 금액 수정", exact: true }).click();
    await page.getByLabel("식비 새 금액").fill("888888");
    await page.getByRole("button", { name: "금액 저장", exact: true }).click();
    await expect(budgets.filter({ hasText: "식비" })).toContainText("예산 ₩888,888");
    await page.getByRole("button", { name: "주거 예산 삭제", exact: true }).click();
    await page.getByRole("button", { name: "주거 삭제 확정", exact: true }).click();
    await expect(budgets).toHaveCount(2);
    await expect(form).toBeVisible();
    expect(await noOverflow(page)).toBe(true);

    await tabs.getByRole("link", { name: "분석", exact: true }).click();
    await expect(page.getByRole("region", { name: "더 깊은 분석", exact: true }).getByText(/Pro에서는 한 해/)).toBeVisible();
  });
}
