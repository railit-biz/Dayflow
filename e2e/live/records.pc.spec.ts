import { expect, signIn, test } from "./support/fixtures";

test("PC에서 거래를 기록하고 고친 값과 삭제가 새로고침 뒤에도 남는다", async ({ page, account }) => {
  await signIn(page, account, "/dashboard/txns");
  const dialog = page.getByRole("dialog", { name: "거래", exact: true });
  const detail = page.getByRole("complementary", { name: "선택한 거래", exact: true });

  await page.getByRole("button", { name: "기록 추가", exact: true }).click();
  await dialog.getByRole("textbox", { name: "한 줄 기록", exact: true }).fill("동네 커피 4800");
  await dialog.getByRole("button", { name: "저장하기", exact: true }).click();
  await expect(dialog).toBeHidden();
  const created = page.getByRole("row", { name: /동네 커피/ });
  await expect(created).toContainText("4,800");
  await expect(created).toContainText("카페");

  await detail.getByRole("button", { name: "수정", exact: true }).click();
  await dialog.getByLabel("내용", { exact: true }).fill("동네 커피와 빵");
  await dialog.getByLabel("금액", { exact: true }).fill("9300");
  await dialog.getByRole("button", { name: "저장하기", exact: true }).click();
  await expect(dialog).toBeHidden();

  await page.reload();
  const edited = page.getByRole("row", { name: /동네 커피와 빵/ });
  await expect(edited).toContainText("9,300");
  await expect(page.getByRole("row", { name: /동네 커피/ })).toHaveCount(1);

  await detail.getByRole("button", { name: "삭제", exact: true }).click();
  await detail.getByRole("group", { name: "동네 커피와 빵 삭제 확인", exact: true }).getByRole("button", { name: "삭제", exact: true }).click();
  await expect(edited).toHaveCount(0);
  expect(await account.rows("transactions")).toEqual([]);
  await page.reload();
  await expect(page.getByText(/기록이 없어요$/)).toBeVisible();
});

test("PC에서 일정을 추가하고 고친 시간과 삭제가 새로고침 뒤에도 남는다", async ({ page, account }) => {
  await signIn(page, account, "/dashboard/calendar");
  const dialog = page.getByRole("dialog", { name: "일정", exact: true });

  await page.getByRole("button", { name: "이 날에 일정 추가", exact: true }).click();
  await dialog.getByLabel("제목", { exact: true }).fill("치과 예약");
  await dialog.getByRole("button", { name: "추가하기", exact: true }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole("button", { name: "치과 예약 일정 수정", exact: true }).click();
  await dialog.getByLabel("제목", { exact: true }).fill("치과 정기 검진");
  await dialog.getByLabel("시작", { exact: true }).fill("16:30");
  await dialog.getByLabel("끝", { exact: true }).fill("17:10");
  await dialog.getByRole("button", { name: "저장하기", exact: true }).click();
  await expect(dialog).toBeHidden();

  await page.reload();
  const edit = page.getByRole("button", { name: "치과 정기 검진 일정 수정", exact: true });
  await edit.click();
  await expect(dialog.getByLabel("시작", { exact: true })).toHaveValue("16:30");
  await expect(dialog.getByLabel("끝", { exact: true })).toHaveValue("17:10");
  await dialog.getByRole("button", { name: "삭제", exact: true }).click();
  await dialog.getByRole("button", { name: "네, 삭제", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(edit).toHaveCount(0);
  expect(await account.rows("calendar_events")).toEqual([]);
  await page.reload();
  await expect(page.getByText("일정이 없어요", { exact: true })).toBeVisible();
});

test("PC에서 메모를 쓰면 자동 저장되고 새로고침과 삭제가 반영된다", async ({ page, account }) => {
  await signIn(page, account, "/dashboard/memo");
  const title = page.getByRole("textbox", { name: "메모 제목", exact: true });
  const body = page.getByLabel("메모 본문", { exact: true });

  // 메모가 없을 때는 머리와 빈 화면에 같은 버튼이 있다.
  await page.getByRole("button", { name: "새 메모", exact: true }).first().click();
  await expect(title).toHaveValue("제목 없는 메모");
  await title.fill("이사 준비");
  await body.fill("전입 신고와 인터넷 이전");
  await expect.poll(() => account.rows("notes")).toEqual([
    expect.objectContaining({ title: "이사 준비", body: expect.stringContaining("전입 신고와 인터넷 이전") }),
  ]);
  await expect(page.getByRole("status").filter({ hasText: "저장했어요" })).toBeVisible();

  await page.reload();
  await expect(title).toHaveValue("이사 준비");
  await expect(body).toContainText("전입 신고와 인터넷 이전");

  page.once("dialog", (confirm) => confirm.accept());
  await page.getByRole("button", { name: "메모 삭제", exact: true }).click();
  await expect(title).toBeHidden();
  expect(await account.rows("notes")).toEqual([]);
  await page.reload();
  await expect(page.getByText("이 폴더엔 아직 메모가 없어요", { exact: true })).toBeVisible();
});

test("PC에서 정기구독을 추가하고 고친 금액과 삭제가 새로고침 뒤에도 남는다", async ({ page, account }) => {
  await signIn(page, account, "/dashboard/subs");
  const dialog = page.getByRole("dialog", { name: "구독", exact: true });

  await page.getByRole("button", { name: "구독 추가", exact: true }).click();
  await dialog.getByLabel("서비스 이름", { exact: true }).fill("영어 회화");
  await dialog.getByLabel("금액", { exact: true }).fill("9900");
  await dialog.getByRole("combobox", { name: "결제일", exact: true }).selectOption("15");
  await dialog.getByRole("button", { name: "추가하기", exact: true }).click();
  await expect(dialog).toBeHidden();

  const row = page.getByRole("row", { name: /영어 회화/ });
  const edit = row.getByRole("button", { name: "영어 회화 수정", exact: true });
  await expect(row).toContainText("9,900");
  await expect(row).toContainText("매월 15일");
  await edit.click();
  await dialog.getByLabel("금액", { exact: true }).fill("12900");
  await dialog.getByRole("button", { name: "저장하기", exact: true }).click();
  await expect(dialog).toBeHidden();

  await page.reload();
  await expect(row).toContainText("12,900");
  await expect(row).toContainText("매월 15일");
  await edit.click();
  await dialog.getByRole("button", { name: "삭제", exact: true }).click();
  await dialog.getByRole("button", { name: "네, 삭제", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(row).toHaveCount(0);
  expect(await account.rows("subscriptions")).toEqual([]);
  await page.reload();
  await expect(page.getByText("아직 등록한 구독이 없어요", { exact: true })).toBeVisible();
});
