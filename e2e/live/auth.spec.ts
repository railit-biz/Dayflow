import { expect, signIn, test } from "./support/fixtures";

test("틀린 비밀번호는 안내하고, 로그인은 새로고침 뒤에도 이어지고, 로그아웃하면 다시 로그인해야 한다", async ({ page, account }) => {
  await page.goto("/login");
  await page.getByLabel("이메일", { exact: true }).fill(account.email);
  await page.getByLabel("비밀번호", { exact: true }).fill("wrong-password");
  await page.getByRole("button", { name: /^로그인/ }).click();
  await expect(page.getByText("이메일 또는 비밀번호가 올바르지 않아요.", { exact: true })).toBeVisible();

  await signIn(page, account, "/dashboard/settings?tab=account");
  const signOut = page.getByRole("button", { name: "로그아웃", exact: true });
  await expect(signOut).toBeVisible();
  await page.reload();
  await signOut.click();
  await expect(page).toHaveURL((url) => url.pathname === "/login");

  // 화면 이동이 아니라 서버(proxy.ts)가 막는지 본다.
  await page.goto("/dashboard/txns");
  await expect(page).toHaveURL((url) => url.pathname === "/login" && url.searchParams.get("next") === "/dashboard/txns");
});
