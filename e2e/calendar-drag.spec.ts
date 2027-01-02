import { expect, test, type Page } from "playwright/test";

const cell = (page: Page, day: number) =>
  page.getByRole("region", { name: "2027년 3월 달력" }).getByRole("button", { name: new RegExp(`^3월 ${day}일`) });

async function drag(page: Page, from: number, to: number) {
  await cell(page, from).hover();
  await page.mouse.down();
  await cell(page, to).hover();
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-03-02T10:00:00+09:00"));
});

test("달력에서 날짜를 끌면 그 기간의 일정을 넣고 고칠 수 있다", async ({ page }, info) => {
  await page.goto("/dashboard/calendar");
  const dialog = page.getByRole("dialog", { name: "일정", exact: true });
  // 뒤로 끌어도 앞 날짜가 시작이다. 주를 넘겨도 된다.
  await drag(page, 16, 11);
  await page.screenshot({ path: info.outputPath("dragging.png") });
  await page.mouse.up();
  await expect(dialog.getByLabel("날짜", { exact: true })).toHaveValue("2027-03-11");
  await expect(dialog.getByLabel("끝 날짜", { exact: true })).toHaveValue("2027-03-16");
  await expect(dialog.getByRole("checkbox", { name: "하루 종일" })).toBeChecked();
  await page.screenshot({ path: info.outputPath("form.png") });
  await dialog.getByLabel("제목", { exact: true }).fill("봄 여행");
  await dialog.getByRole("button", { name: "추가하기", exact: true }).click();
  await expect(dialog).toBeHidden();

  for (const day of [11, 14, 16]) await expect(cell(page, day)).toHaveAccessibleName(/봄 여행/);
  for (const day of [10, 17]) await expect(cell(page, day)).not.toHaveAccessibleName(/봄 여행/);
  await page.screenshot({ path: info.outputPath("saved.png") });

  // 시작을 옮기면 길이가 그대로다.
  await cell(page, 14).click();
  await expect(page.getByText("3월 11일~16일", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "봄 여행 일정 수정", exact: true }).click();
  await dialog.getByLabel("날짜", { exact: true }).fill("2027-03-22");
  await expect(dialog.getByLabel("끝 날짜", { exact: true })).toHaveValue("2027-03-27");
  await dialog.getByLabel("끝 날짜", { exact: true }).fill("2027-03-20");
  await dialog.getByRole("button", { name: "저장하기", exact: true }).click();
  await expect(dialog.getByText("끝 날짜가 시작보다 빨라요.")).toBeVisible();
  await dialog.getByLabel("끝 날짜", { exact: true }).fill("2027-03-23");
  await dialog.getByRole("button", { name: "저장하기", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(cell(page, 23)).toHaveAccessibleName(/봄 여행/);
  await expect(cell(page, 14)).not.toHaveAccessibleName(/봄 여행/);
});

test("한 칸을 누르면 고르기만 하고, 끌다가 Esc 를 누르거나 되돌아오면 넣지 않는다", async ({ page }) => {
  await page.goto("/dashboard/calendar");
  const dialog = page.getByRole("dialog");
  await cell(page, 9).click();
  await expect(cell(page, 9)).toHaveAttribute("aria-pressed", "true");
  await drag(page, 11, 13);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await drag(page, 11, 13);
  await cell(page, 11).hover();
  await page.mouse.up();
  await expect(cell(page, 11)).toHaveAttribute("aria-pressed", "true");
  await expect(dialog).toHaveCount(0);
});

test("모바일은 하루 종일을 켜고 끝 날짜를 고른다", async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dashboard/calendar");
  await page.getByRole("main").getByRole("button", { name: "일정 추가", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "새 일정", exact: true });
  await sheet.getByLabel("제목", { exact: true }).fill("출장");
  await expect(sheet.getByLabel("끝 날짜", { exact: true })).toHaveCount(0);
  await sheet.getByRole("checkbox", { name: "하루 종일" }).check();
  await sheet.getByLabel("끝 날짜", { exact: true }).fill("2027-03-04");
  await page.screenshot({ path: info.outputPath("mobile.png") });
  await sheet.getByRole("button", { name: "추가하기", exact: true }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByText("3월 2일~4일", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: /^3월 4일/ }).click();
  await expect(page.getByText("출장", { exact: true })).toBeVisible();
});
