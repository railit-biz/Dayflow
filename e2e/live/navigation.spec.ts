import { expect, signIn, test } from "./support/fixtures";

const MOBILE = [["거래", "/dashboard/txns"], ["캘린더", "/dashboard/calendar"], ["메모", "/dashboard/memo"], ["홈", "/dashboard"]] as const;
const PC = [["거래", "/dashboard/txns"], ["정기구독", "/dashboard/subs"], ["캘린더", "/dashboard/calendar"], ["메모", "/dashboard/memo"], ["홈", "/dashboard"]] as const;

test("느린 연결에서도 메뉴와 탭이 바로 바뀐다", async ({ page, account, isMobile }) => {
  await signIn(page, account, "/dashboard");
  const nav = page.getByRole("navigation", { name: isMobile ? "탭" : "주 메뉴", exact: true });
  await expect(nav).toBeVisible();
  await page.waitForLoadState("networkidle");
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 400, downloadThroughput: -1, uploadThroughput: -1 });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const requests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/dashboard")) requests.push(request.url());
  });
  for (const round of ["처음", "다시"]) {
    for (const [name, path] of isMobile ? MOBILE : PC) {
      const item = nav.getByRole(isMobile ? "button" : "link", { name, exact: true });
      requests.length = 0;
      const ms = await item.evaluate((el, target) => new Promise<number>((resolve) => {
        const start = performance.now();
        const check = () => (el.getAttribute("aria-current") === "page" && location.pathname === target
          ? resolve(Math.round(performance.now() - start)) : requestAnimationFrame(check));
        (el as HTMLElement).click();
        check();
      }), path);
      // 서버에 다녀오면 400ms 를 넘는다.
      expect(ms, `${round} ${name} 이동`).toBeLessThan(300);
      if (isMobile) expect(requests, `${name} 탭이 서버를 기다린다`).toEqual([]);
      await page.waitForTimeout(700);
    }
  }
});

test("휴대폰 화면에서 탭을 옮긴 뒤 창을 넓히면 PC 도 그 화면을 보여 준다", async ({ page, account, isMobile }) => {
  test.skip(!isMobile);
  await signIn(page, account, "/dashboard");
  await page.getByRole("navigation", { name: "탭", exact: true }).getByRole("button", { name: "메모", exact: true }).tap();
  await expect(page).toHaveURL(/\/dashboard\/memo$/);
  await page.setViewportSize({ width: 1440, height: 960 });
  await expect(page.getByRole("navigation", { name: "주 메뉴", exact: true }).getByRole("link", { name: "메모", exact: true }))
    .toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("main").getByRole("heading", { name: "메모", exact: true }).first()).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goBack();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("navigation", { name: "탭", exact: true }).getByRole("button", { name: "홈", exact: true }))
    .toHaveAttribute("aria-current", "page");
});
