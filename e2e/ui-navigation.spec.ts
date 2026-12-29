import { expect, test } from "playwright/test";

test("거래 보기 옵션은 방향키로 포커스하고 Enter로 선택한다", async ({ page }) => {
  await page.goto("/dashboard/txns");
  const view = page.getByRole("group", { name: "보기", exact: true });
  const list = view.getByRole("button", { name: "내역", exact: true });
  const analysis = view.getByRole("button", { name: "분석", exact: true });
  await list.focus();

  await page.keyboard.press("ArrowRight");
  await expect(analysis).toBeFocused();
  await expect(list).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("ArrowRight");
  await expect(list).toBeFocused();
  await page.keyboard.press("End");
  await expect(analysis).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(analysis).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("region", { name: "월별 추이", exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "분류별 지출", exact: true })).toBeVisible();
});

test("사이드바에서 대시보드 밖 도구로 이동하면 탭 제목도 바뀐다", async ({ page }) => {
  await page.goto("/dashboard");
  const menu = page.getByRole("navigation", { name: "주 메뉴", exact: true });
  await menu.getByRole("link", { name: "거래", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard\/txns$/);
  await expect(page).toHaveTitle(/^(\[개발\] )?거래 · Dayflow$/);

  await menu.getByRole("link", { name: "이미지 자르기", exact: true }).click();
  await expect(page).toHaveURL(/\/tools\/crop$/);
  await expect(page.getByRole("heading", { level: 1, name: "이미지 자르기", exact: true })).toBeVisible();
  await expect(page).toHaveTitle(/^(\[개발\] )?이미지 자르기 · Dayflow$/);
});
