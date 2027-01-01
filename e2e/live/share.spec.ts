import { expect, signIn, test } from "./support/fixtures";

test("메모를 공유하면 로그인하지 않은 사람이 읽기만 하고, 끄면 닫힌다", async ({ page, account, browser, baseURL }, info) => {
  const mobile = info.project.name === "mobile";
  await signIn(page, account, "/dashboard/memo");
  await page.getByRole("button", { name: "새 메모", exact: true }).first().click();
  const title = page.getByRole("textbox", { name: "메모 제목", exact: true });
  await expect(title).toHaveValue("");
  await title.fill("이사 준비");
  await page.getByLabel("메모 본문", { exact: true }).fill("전입 신고와 인터넷 이전");
  await expect.poll(() => account.rows("notes")).toEqual([
    expect.objectContaining({ title: "이사 준비", body: expect.stringContaining("전입 신고") }),
  ]);

  await page.getByRole("button", { name: "메모 공유", exact: true }).click();
  const panel = page.getByRole("dialog", { name: "메모 공유", exact: true });
  const toggle = panel.getByRole("switch", { name: "링크로 공유", exact: true });
  const link = panel.getByRole("textbox", { name: "공유 링크", exact: true });
  await expect(toggle).not.toBeChecked();
  await toggle.click();
  await expect(toggle).toBeChecked();
  const first = await link.inputValue();
  expect(first).toMatch(new RegExp(`^${baseURL}/m/[0-9a-f]{32}$`));
  expect(await panel.evaluate((node) => {
    const box = node.getBoundingClientRect();
    return box.left >= 0 && box.right <= window.innerWidth && node.scrollWidth <= node.clientWidth;
  })).toBe(true);
  await page.screenshot({ path: info.outputPath("share-panel.png") });

  // 로그인하지 않은 다른 브라우저.
  const guest = await browser.newContext({ viewport: page.viewportSize(), isMobile: mobile });
  const visitor = await guest.newPage();
  const response = await visitor.goto(first);
  expect(response?.status()).toBe(200);
  await expect(visitor.getByRole("heading", { level: 1, name: "이사 준비", exact: true })).toBeVisible();
  const body = visitor.getByLabel("메모 본문", { exact: true });
  await expect(body).toContainText("전입 신고와 인터넷 이전");
  await expect(body).toHaveAttribute("contenteditable", "false");
  await expect(visitor.getByRole("textbox")).toHaveCount(0);
  await expect(visitor.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  expect(await visitor.content()).not.toContain(account.email);

  // API 로 직접 저장한 본문의 스크립트는 그리지 않는다.
  await account.setNoteBody(`<p>고친 본문</p><script>window.hacked = 1</script><img src="/icon" onerror="window.hacked = 1">
    <p><a href="javascript:window.hacked = 1">나쁜 링크</a> <a href="https://example.invalid/">좋은 링크</a></p><iframe src="/"></iframe>
    <ul data-type="taskList"><li data-type="taskItem" data-checked="true"><p>상자 포장</p></li></ul>`);
  await visitor.reload();
  await expect(body).toContainText("고친 본문");
  await expect(body.locator("script, iframe, [onerror], a[href^='javascript']")).toHaveCount(0);
  await expect(body.getByRole("link", { name: "좋은 링크", exact: true })).toHaveAttribute("rel", /noopener/);
  await expect(body.getByRole("checkbox")).toBeChecked();
  expect(await visitor.evaluate(() => "hacked" in window)).toBe(false);
  await visitor.screenshot({ path: info.outputPath("shared-memo.png") });

  await toggle.click();
  await expect(toggle).not.toBeChecked();
  expect((await visitor.reload())?.status()).toBe(404);
  await expect(visitor.getByText("열 수 없는 링크예요", { exact: true })).toBeVisible();

  // 다시 켜면 새 주소가 생기고 예전 주소는 닫혀 있다.
  await toggle.click();
  await expect(toggle).toBeChecked();
  const second = await link.inputValue();
  expect(second).not.toBe(first);
  expect((await visitor.goto(first))?.status()).toBe(404);
  expect((await visitor.goto(second))?.status()).toBe(200);
  await guest.close();
});
