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
  test((mobile ? "모바일" : "PC") + " 저축 목표 진행률·수정·삭제와 Pro 안내", async ({ page }) => {
    if (mobile) await page.setViewportSize({ width: 360, height: 800 });
    await page.clock.setFixedTime(new Date("2026-12-18T12:00:00+09:00"));
    await page.goto("/dashboard/txns");
    await openView(page, mobile, "저축 목표");
    const add = page.getByRole("button", { name: "목표 추가", exact: true });
    // 모바일은 추가 버튼을 눌러야 폼이 열린다.
    if (mobile) await add.click();
    const form = mobile
      ? page.getByRole("form", { name: "새 저축 목표", exact: true })
      : page.getByRole("region", { name: "목표 추가", exact: true });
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
    await expect(add).toHaveCount(0);
    if (mobile) await expectProSheet(page, /^목표 더 추가하기/);
    await goals.getByRole("button", { name: "여행 자금 목표 수정", exact: true }).click();
    const edit = page.getByRole(mobile ? "form" : "region", { name: "여행 자금 수정", exact: true });
    await edit.getByLabel("모은 금액").fill("100000");
    await edit.getByRole("button", { name: "목표 저장", exact: true }).click();
    await expect(goals.getByText("목표 달성!")).toBeVisible();
    await expect(progress).toHaveAttribute("aria-valuetext", "100%");
    await goals.getByRole("button", { name: "여행 자금 삭제", exact: true }).click();
    await goals.getByRole("button", { name: "여행 자금 삭제 확정", exact: true }).click();
    await expect(progress).toHaveCount(0);
    await expect(add).toBeVisible();
    expect(await noOverflow(page)).toBe(true);

    await openView(page, mobile, "분석");
    if (mobile) {
      await expect(page.getByRole("list", { name: "Pro 분석", exact: true }).getByText(/분류별로 지출이 얼마나/)).toBeVisible();
      await expectProSheet(page, /^분류별 지출 비교/);
    } else {
      await expect(page.getByRole("region", { name: "더 깊은 분석", exact: true }).getByText(/Pro에서는 분류별로/)).toBeVisible();
    }
    await page.goto("/dashboard");
    await page.getByRole("button", { name: /홈 위젯 편집/ }).click();
    await expect(page.getByText(/Pro에서는 홈 위젯/)).toBeVisible();
  });
}
