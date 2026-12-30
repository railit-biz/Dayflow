import { expect, test } from "playwright/test";

for (const width of [1440, 390]) {
  test(`로그인 ${width}px에서 빈 칸이나 틀린 이메일로 누르면 이유를 알린다`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/login");
    const submit = page.getByRole("button", { name: "로그인", exact: true });
    const reason = page.getByText("이메일과 비밀번호를 확인해 주세요.");
    await expect(submit).toBeEnabled();
    await expect(reason).toHaveCount(0);
    await submit.click();
    await expect(reason).toBeVisible();
    await page.getByLabel("이메일", { exact: true }).fill("minji@");
    await page.getByLabel("비밀번호", { exact: true }).fill("short");
    await submit.click();
    await expect(reason).toBeVisible();
    await expect(submit).toBeEnabled();
    await expect(page).toHaveURL(/\/login/);
  });
}
