import { expect, test, type Page } from "playwright/test";

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});

const viewChip = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "거래 보기", exact: true }).getByRole("button", { name, exact: true });

test("모바일 거래에서 고른 보기는 새로고침해도 남는다", async ({ page }) => {
  await page.goto("/dashboard/txns");
  await expect(viewChip(page, "내역")).toHaveAttribute("aria-current", "page");
  await viewChip(page, "예산").tap();
  const budgets = page.getByRole("region", { name: "이번 달 분류별 예산", exact: true });
  await expect(page).toHaveURL(/\/dashboard\/txns\?tab=budget$/);
  await expect(budgets).toBeVisible();

  await page.reload();
  await expect(page).toHaveURL(/\/dashboard\/txns\?tab=budget$/);
  await expect(viewChip(page, "예산")).toHaveAttribute("aria-current", "page");
  await expect(budgets).toBeVisible();
});

test("모바일 거래에서 보기를 여러 번 바꿔도 뒤로가기 한 번에 이전 화면으로 돌아간다", async ({ page }) => {
  await page.goto("/dashboard");
  const tabs = page.getByRole("navigation", { name: "탭", exact: true });
  await tabs.getByRole("button", { name: "거래", exact: true }).tap();
  await expect(page).toHaveURL(/\/dashboard\/txns$/);
  await viewChip(page, "예산").tap();
  await expect(page).toHaveURL(/\?tab=budget$/);
  await viewChip(page, "분석").tap();
  await expect(page).toHaveURL(/\?tab=analysis$/);

  await page.goBack();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(tabs.getByRole("button", { name: "홈", exact: true })).toHaveAttribute("aria-current", "page");

  // 앞으로 가면 마지막에 보던 보기가 열린다.
  await page.goForward();
  await expect(page).toHaveURL(/\/dashboard\/txns\?tab=analysis$/);
  await expect(viewChip(page, "분석")).toHaveAttribute("aria-current", "page");
});

test("모바일 거래에서 다른 보기에 다녀와도 내역 필터가 남는다", async ({ page }) => {
  // 월초에는 이번 달 급여가 아직 없어 수입 줄과 "남은 예산"이 나오지 않는다.
  await page.clock.setFixedTime(new Date("2026-12-31T09:30:00+09:00"));
  await page.goto("/dashboard/txns");
  const history = page.getByRole("region", { name: "내역", exact: true });
  const income = history.getByRole("group", { name: "거래 필터", exact: true }).getByRole("button", { name: /^수입/ });
  // 금액이 이름에 들어 있어 지출과 수입 줄을 부호로 가른다.
  const expenseRows = history.getByRole("button", { name: /−₩/ });
  const incomeRows = history.getByRole("button", { name: /\+₩/ });
  await expect(expenseRows.first()).toBeVisible();
  await income.tap();
  await expect(expenseRows).toHaveCount(0);
  await expect(incomeRows.first()).toBeVisible();

  await viewChip(page, "예산").tap();
  await expect(history).toHaveCount(0);
  await viewChip(page, "내역").tap();
  await expect(income).toHaveAttribute("aria-pressed", "true");
  await expect(incomeRows.first()).toBeVisible();
  await expect(expenseRows).toHaveCount(0);
});
