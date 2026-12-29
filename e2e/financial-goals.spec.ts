import { expect, test, type Page } from "playwright/test";

const noOverflow = (page: Page) =>
  page.getByRole("main").evaluate((el) => el.scrollWidth <= el.clientWidth + 1);

for (const mobile of [false, true]) {
  test((mobile ? "모바일" : "PC") + " 저축 목표 진행률·수정·삭제와 Pro 안내", async ({ page }) => {
    if (mobile) await page.setViewportSize({ width: 360, height: 800 });
    await page.clock.setFixedTime(new Date("2026-12-18T12:00:00+09:00"));
    await page.goto("/dashboard/txns");
    if (mobile) {
      const tools = page.getByRole("region", { name: "거래 관리" });
      await tools.getByRole("button", { name: "저축 목표" }).click();
      await tools.getByLabel("목표 이름").fill("여행 자금");
      await tools.getByLabel("목표 금액").fill("100000");
      await tools.getByLabel("모은 금액").fill("20000");
      await tools.getByLabel("목표일").fill("2027-02-28");
      await tools.getByText("목표 추가").click();
      await expect(tools.getByText("여행 자금 · 20%")).toBeVisible();
      await expect(tools.getByText(/매월 ₩26,667 필요/)).toBeVisible();
      await expect(tools.getByText("목표 추가")).toHaveCount(0);
      await tools.getByText("목표 수정").click();
      await tools.getByLabel("모은 금액").fill("100000");
      await tools.getByText("목표 저장").click();
      await expect(tools.getByText("목표 달성!")).toBeVisible();
      await tools.getByText("삭제", { exact: true }).click();
      await tools.getByText("삭제 확정").click();
      await expect(tools.getByText("목표 추가")).toBeVisible();
      expect(await tools.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      await page.locator("summary").filter({ hasText: "분류별 지출 비교" }).click();
      await expect(page.getByText(/Pro에서는 분류별로/)).toBeVisible();
    } else {
      const tabs = page.getByRole("navigation", { name: "거래 보기", exact: true });
      await tabs.getByRole("link", { name: "저축 목표", exact: true }).click();
      const form = page.getByRole("region", { name: "목표 추가", exact: true });
      await form.getByLabel("목표 이름").fill("여행 자금");
      await form.getByLabel("목표 금액").fill("100000");
      await form.getByLabel("모은 금액").fill("20000");
      await form.getByLabel("목표일").fill("2027-02-28");
      await form.getByRole("button", { name: "목표 추가", exact: true }).click();
      const goals = page.getByRole("region", { name: "저축 목표", exact: true });
      const progress = goals.getByRole("progressbar", { name: "여행 자금 달성률", exact: true });
      await expect(progress).toHaveAttribute("aria-valuetext", "20%");
      await expect(goals.getByText(/매월 ₩26,667 필요/)).toBeVisible();
      await expect(form).toHaveCount(0);
      await goals.getByRole("button", { name: "여행 자금 목표 수정", exact: true }).click();
      const edit = page.getByRole("region", { name: "여행 자금 수정", exact: true });
      await edit.getByLabel("모은 금액").fill("100000");
      await edit.getByRole("button", { name: "목표 저장", exact: true }).click();
      await expect(goals.getByText("목표 달성!")).toBeVisible();
      await expect(progress).toHaveAttribute("aria-valuetext", "100%");
      await goals.getByRole("button", { name: "여행 자금 삭제", exact: true }).click();
      await goals.getByRole("button", { name: "여행 자금 삭제 확정", exact: true }).click();
      await expect(progress).toHaveCount(0);
      await expect(form).toBeVisible();
      expect(await noOverflow(page)).toBe(true);
      await tabs.getByRole("link", { name: "분석", exact: true }).click();
      await expect(page.getByRole("region", { name: "더 깊은 분석", exact: true }).getByText(/Pro에서는 분류별로/)).toBeVisible();
    }
    await page.goto("/dashboard");
    await page.getByRole("button", { name: /홈 위젯 편집/ }).click();
    await expect(page.getByText(/Pro에서는 홈 위젯/)).toBeVisible();
  });
}
