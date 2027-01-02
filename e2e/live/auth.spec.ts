import { Account, expect, signIn, test } from "./support/fixtures";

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

test("남이 보낸 메일 링크는 열기만 해서는 계정이 바뀌지 않고, 계속하기를 눌러야 로그인된다", async ({ page, account }) => {
  const other = await Account.create();
  const settings = "/dashboard/settings?tab=account";
  // 사이드바에는 이메일의 앞부분이 이름으로 보인다.
  const nameOf = ({ email }: Account) => email.split("@")[0];
  await signIn(page, account, settings);

  await page.goto(`/auth/callback?token_hash=${other.id}&type=signup&next=${encodeURIComponent(settings)}`);
  await expect(page).toHaveURL((url) => url.pathname === "/auth/confirm");
  await expect(page.getByText(account.email)).toBeVisible();
  await page.getByRole("link", { name: "취소", exact: true }).click();
  await expect(page).toHaveURL((url) => url.pathname === "/dashboard");
  await page.goto(settings);
  await expect(page.getByText(nameOf(account)).first()).toBeVisible();

  await page.goto(`/auth/callback?token_hash=${other.id}&type=signup&next=${encodeURIComponent(settings)}`);
  await page.getByRole("button", { name: "계속하기", exact: true }).click();
  await expect(page).toHaveURL((url) => url.pathname + url.search === settings);
  await expect(page.getByText(nameOf(other)).first()).toBeVisible();
});

test("다른 사이트가 보낸 로그인 확인은 거절한다", async ({ request, account }) => {
  const response = await request.post("/auth/callback", {
    headers: { origin: "https://other.invalid" }, form: { token_hash: account.id, type: "signup" }, maxRedirects: 0,
  });
  expect(response.status()).toBe(403);
});

test("로그아웃 요청이 실패해도 이 브라우저에는 로그인이 남지 않는다", async ({ page, account }) => {
  await signIn(page, account, "/dashboard/settings?tab=account");
  await page.route("**/auth/v1/logout**", (route) => route.abort());
  await page.getByRole("button", { name: "로그아웃", exact: true }).click();
  await expect(page).toHaveURL((url) => url.pathname === "/login");
  await page.goto("/dashboard/txns");
  await expect(page).toHaveURL((url) => url.pathname === "/login");
});
