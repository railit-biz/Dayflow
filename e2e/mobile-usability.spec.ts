import { expect, test, type Page } from "playwright/test";

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  timezoneId: "Asia/Seoul",
});

const tabs = (page: Page) => page.getByRole("navigation", { name: "탭", exact: true });

test("자주 쓰는 정보는 지운 뒤 되돌릴 수 있다", async ({ page }) => {
  await page.goto("/dashboard");
  const pins = page.getByRole("region", { name: "자주 쓰는 정보", exact: true });
  const rows = pins.getByRole("listitem");
  await expect(rows.first()).toBeVisible();
  const before = await rows.count();
  const name = await rows.first().getByRole("button").first().innerText();

  await pins.getByRole("button", { name: `"${name}" 삭제`, exact: true }).tap();
  await expect(rows).toHaveCount(before - 1);
  await expect(pins.getByRole("status").filter({ hasText: `"${name}" 지웠어요` })).toBeVisible();
  await pins.getByRole("button", { name: "되돌리기", exact: true }).tap();
  await expect(rows).toHaveCount(before);
  await expect(pins.getByRole("button", { name, exact: true })).toBeVisible();
  await expect(pins.getByRole("button", { name: "되돌리기", exact: true })).toHaveCount(0);
});

test("거래 탭에서 지난달로 옮기면 내역과 분석이 같은 달을 본다", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-23T09:30:00+09:00"));
  await page.goto("/dashboard/txns");
  const month = page.getByRole("group", { name: "월 이동", exact: true });
  const views = page.getByRole("navigation", { name: "거래 보기", exact: true });
  await expect(month.getByText("2026년 12월", { exact: true })).toBeVisible();
  await expect(month.getByRole("button", { name: "이번 달", exact: true })).toHaveCount(0);

  await month.getByRole("button", { name: "이전 달", exact: true }).tap();
  await expect(page.getByRole("region", { name: "2026년 11월 · 지출", exact: true })).toBeVisible();
  const days = page.getByRole("region", { name: "내역", exact: true }).getByRole("heading", { level: 3 });
  await expect(days.first()).toHaveText(/^11월/);
  await views.getByRole("button", { name: "분석", exact: true }).tap();
  await expect(page.getByRole("region", { name: "11월 소비 리포트", exact: true })).toBeVisible();

  await month.getByRole("button", { name: "이번 달", exact: true }).tap();
  await expect(page.getByRole("region", { name: "12월 소비 리포트", exact: true })).toBeVisible();

  // 한 달을 끝까지 보면 앞 달로 이어지고 맨 위부터 보인다.
  await views.getByRole("button", { name: "내역", exact: true }).tap();
  const more = page.getByRole("button", { name: "지난 기록 더 보기", exact: true });
  const previous = page.getByRole("button", { name: "2026년 11월 내역 보기", exact: true });
  await expect(more.or(previous)).toBeVisible();
  while (await more.isVisible()) await more.tap();
  await previous.tap();
  await expect(month.getByText("2026년 11월", { exact: true })).toBeInViewport();
  await expect(days.first()).toHaveText(/^11월/);
});

test("빠른 기록에서 분류와 날짜를 그 자리에서 고쳐 저장한다", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-23T09:30:00+09:00"));
  await page.goto("/dashboard/txns");
  await tabs(page).getByRole("button", { name: "거래 기록하기", exact: true }).tap();
  const quick = page.getByRole("dialog", { name: "빠른 기록", exact: true });
  await quick.getByLabel("한 줄 기록", { exact: true }).fill("점심 고침확인 9500");

  await quick.getByRole("button", { name: "분류 식비 고치기", exact: true }).tap();
  const cats = quick.getByRole("group", { name: "분류 고르기", exact: true });
  await cats.getByRole("button", { name: "외식", exact: true }).tap();
  await expect(cats).toBeHidden();
  await quick.getByRole("button", { name: "날짜 오늘 고치기", exact: true }).tap();
  await quick.getByLabel("날짜", { exact: true }).fill("2026-12-22");
  await expect(quick.getByRole("button", { name: "날짜 어제 고치기", exact: true })).toBeVisible();
  await quick.getByRole("button", { name: "저장하기", exact: true }).tap();
  await expect(quick).toBeHidden();

  await page.getByRole("region", { name: "내역", exact: true })
    .getByRole("button", { name: /점심 고침확인(?!.*(수정|삭제)$)/ }).tap();
  const edit = page.getByRole("dialog", { name: "거래 수정", exact: true });
  await expect(edit.getByRole("button", { name: "외식", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(edit.getByLabel("날짜", { exact: true })).toHaveValue("2026-12-22");
});

for (const from of ["/dashboard", "/dashboard/txns"]) {
  test(`${from} 에서 검색한 할 일을 고르면 홈의 그 줄까지 간다`, async ({ page }) => {
    // 월초에는 이번 달 급여가 아직 없어 수입 줄과 "남은 예산"이 나오지 않는다.
    await page.clock.setFixedTime(new Date("2026-12-31T09:30:00+09:00"));
    await page.goto(from);
    await page.getByRole("button", { name: "검색", exact: true }).tap();
    const search = page.getByRole("dialog", { name: "검색", exact: true });
    await search.getByRole("searchbox").fill("장보기");
    const todos = search.getByRole("region", { name: "할 일", exact: true });
    await expect(search.getByRole("region").first()).toHaveAccessibleName("할 일");
    await todos.getByRole("button", { name: /장보기/ }).first().tap();

    await expect(search).toBeHidden();
    const row = page.getByRole("region", { name: "오늘 할 일", exact: true }).getByRole("listitem").filter({ hasText: "장보기" }).first();
    await expect(row).toBeInViewport({ ratio: 1 });
    await expect(row).toBeFocused();
    // 다른 탭에 다녀와도 다시 끌려 내려가지 않는다. 개발 서버 표시가 홈 버튼을 가려 키보드로 누른다.
    await tabs(page).getByRole("button", { name: "메모", exact: true }).tap();
    await expect(page.getByRole("heading", { name: "메모", level: 1 })).toBeVisible();
    await tabs(page).getByRole("button", { name: "홈", exact: true }).press("Enter");
    await expect(page.getByRole("region", { name: "남은 예산", exact: true })).toBeInViewport();
  });
}
