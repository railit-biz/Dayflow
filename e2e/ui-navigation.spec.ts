import { expect, test } from "playwright/test";

test("거래 유형은 방향키로 포커스하고 Enter로 선택한다", async ({ page }) => {
  await page.goto("/dashboard/txns");
  const type = page.getByRole("group", { name: "유형", exact: true });
  const all = type.getByRole("button", { name: "전체", exact: true });
  const expense = type.getByRole("button", { name: "지출", exact: true });
  const income = type.getByRole("button", { name: "수입", exact: true });
  await all.focus();

  await page.keyboard.press("ArrowRight");
  await expect(expense).toBeFocused();
  await expect(all).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("End");
  await expect(income).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(all).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(income).toBeFocused();
  await expect(all).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Enter");

  await expect(income).toHaveAttribute("aria-pressed", "true");
  await expect(all).toHaveAttribute("aria-pressed", "false");
});

test("거래 보기 탭은 주소로 나뉘고 뒤로가기로 이전 탭에 돌아온다", async ({ page }) => {
  await page.goto("/dashboard/txns");
  const tabs = page.getByRole("navigation", { name: "거래 보기", exact: true });
  const list = tabs.getByRole("link", { name: "내역", exact: true });
  const analysis = tabs.getByRole("link", { name: "분석", exact: true });
  await expect(list).toHaveAttribute("aria-current", "page");

  await analysis.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/dashboard\/txns\?tab=analysis$/);
  await expect(analysis).toHaveAttribute("aria-current", "page");
  await expect(list).not.toHaveAttribute("aria-current");
  await expect(page.getByRole("region", { name: "월별 추이", exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "분류별 지출", exact: true })).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/\/dashboard\/txns$/);
  await expect(list).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("region", { name: "거래 목록", exact: true })).toBeVisible();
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
