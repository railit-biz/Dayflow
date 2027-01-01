import { expect, signIn, test } from "./support/fixtures";

test("구글 캘린더를 연결하면 일정이 보이고, 권한이 풀리거나 끊으면 사라진다", async ({ page, account }, info) => {
  const mobile = info.project.name === "mobile";
  const settings = "/dashboard/settings?tab=connections";
  const connect = page.getByRole("button", { name: "연결하기", exact: true });
  const disconnect = page.getByRole("button", { name: "구글 캘린더 연결 끊기", exact: true });
  const event = page.getByRole("link", { name: "구글 팀 회의 구글 캘린더에서 열기", exact: true });
  const notice = page.getByRole("status").filter({ hasText: "구글" });
  await account.google("up");
  await signIn(page, account, settings);

  await connect.click();
  await page.getByRole("button", { name: "취소", exact: true }).click();
  await expect(notice).toContainText("연결을 취소했어요");
  await expect(page).toHaveURL(settings);
  await connect.click();
  await page.getByRole("button", { name: "일부만 허용", exact: true }).click();
  await expect(notice).toContainText("두 권한을 모두 허용");

  await connect.click();
  await page.getByRole("button", { name: "모두 허용", exact: true }).click();
  await expect(notice).toContainText("구글 캘린더를 연결했어요");
  await expect(disconnect).toBeVisible();
  await page.screenshot({ path: info.outputPath("connected.png"), fullPage: true });

  await page.goto("/dashboard/calendar");
  await expect(event).toHaveAttribute("href", /^https:\/\/www\.google\.com\/calendar\//);
  await expect(page.getByText("거절한 회의")).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("calendar.png") });
  await page.goto("/dashboard");
  const upcoming = page.getByRole("region", { name: "다가오는 일", exact: true });
  await expect(upcoming.getByRole("link", { name: /구글 팀 회의/ })).toBeVisible();
  await upcoming.screenshot({ path: info.outputPath("home.png") });

  // 구글이 답하지 않으면 다시 시도하고, 그동안 내 캘린더는 쓸 수 있다.
  await account.google("down");
  await page.goto("/dashboard/calendar");
  await expect(notice).toContainText("구글 일정을 불러오지 못했어요");
  await expect(page.getByRole("button", { name: mobile ? "일정 추가" : "이 날에 일정 추가", exact: true }).last()).toBeVisible();
  await account.google("up");
  await page.getByRole("button", { name: "다시 시도", exact: true }).click();
  await expect(event).toBeVisible();

  // 이용자가 구글 쪽에서 권한을 지웠다.
  await account.google("revoked");
  await page.reload();
  await expect(notice).toContainText("연결이 끊겨서");
  await page.getByRole("link", { name: "다시 연결하기", exact: true }).click();
  await page.getByRole("button", { name: "다시 연결", exact: true }).click();
  await page.getByRole("button", { name: "모두 허용", exact: true }).click();
  await expect(notice).toContainText("구글 캘린더를 연결했어요");

  await disconnect.click();
  await page.getByRole("button", { name: "끊기", exact: true }).click();
  await expect(connect).toBeVisible();
  await page.goto("/dashboard/calendar");
  await expect(page.getByRole("heading", { name: mobile ? /월/ : "캘린더" }).first()).toBeVisible();
  await expect(event).toHaveCount(0);
});
