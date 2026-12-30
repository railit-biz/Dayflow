import { expect, test } from "playwright/test";

test("빠른 검색은 분류마다 3개만 보이고 더 보기를 누르면 그 분류만 늘어난다", async ({ page }) => {
  await page.goto("/dashboard/txns");
  await expect(page.getByRole("button", { name: "기록 추가", exact: true })).toBeVisible();
  await page.keyboard.press("Control+k");
  const search = page.getByRole("dialog", { name: "빠른 검색", exact: true });
  const input = search.getByRole("textbox", { name: "검색어 입력" });
  // 데모 데이터에서 거래·일정·구독이 모두 3개 넘게 걸리는 검색어.
  await input.fill("00");

  const rowsOf = (name: string) =>
    search.getByRole("region", { name: new RegExp(`^${name} · \\d+개$`) }).getByRole("listitem");
  const more = (name: string) => search.getByRole("button", { name: `${name} 더 보기`, exact: true });
  for (const name of ["거래", "일정", "구독"]) {
    await expect(rowsOf(name)).toHaveCount(3);
    await expect(more(name)).toBeVisible();
  }

  const txns = rowsOf("거래");
  await more("거래").click();
  await expect.poll(() => txns.count()).toBeGreaterThan(3);
  await expect(rowsOf("일정")).toHaveCount(3);
  await expect(rowsOf("구독")).toHaveCount(3);
  // 입력칸으로 돌아와 새로 나온 첫 거래부터 화살표를 이어서 쓴다.
  await expect(input).toBeFocused();
  const status = search.getByRole("status");
  // 이름이 맞는 분류가 거래보다 먼저 올 수 있어 앞에 보이는 줄 수를 더한다. "더 보기" 는 목록 밖에 있다.
  const names = await search.getByRole("region").evaluateAll((regions) =>
    regions.map((region) => ({ txns: region.textContent?.startsWith("거래 ·"), rows: region.querySelectorAll("li").length })));
  const before = names.slice(0, names.findIndex(({ txns }) => txns)).reduce((sum, { rows }) => sum + rows, 0);
  await expect(status).toHaveText(new RegExp(`표시한 \\d+개 중 ${before + 4}번째, `));
  await page.keyboard.press("ArrowDown");
  await expect(status).toHaveText(new RegExp(`표시한 \\d+개 중 ${before + 5}번째, `));

  // 검색어를 바꾸면 다시 3개부터 보인다.
  await input.fill("스타벅스");
  await expect(txns).toHaveCount(3);
});
