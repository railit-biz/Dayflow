import type { Page } from "playwright/test";
import { expect, signIn, test } from "./support/fixtures";

/** 하단 가운데 ＋ 버튼. 보고 있는 화면에 따라 이름이 바뀐다. */
const addButton = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "탭", exact: true }).getByRole("button", { name, exact: true });

test("모바일에서 거래를 기록하고 고친 값과 삭제가 새로고침 뒤에도 남는다", async ({ page, account }) => {
  await signIn(page, account, "/dashboard/txns");
  const quick = page.getByRole("dialog", { name: "빠른 기록", exact: true });
  const edit = page.getByRole("dialog", { name: "거래 수정", exact: true });
  const row = page.getByRole("region", { name: "내역", exact: true }).getByRole("button", { name: /동네 커피(?!.*(수정|삭제)$)/ });

  await addButton(page, "거래 기록하기").tap();
  await quick.getByLabel("한 줄 기록", { exact: true }).fill("동네 커피 4800");
  await quick.getByRole("button", { name: "저장하기", exact: true }).tap();
  await expect(quick).toBeHidden();
  await expect(row).toContainText("4,800");
  await expect(row).toContainText("카페");

  await row.tap();
  await edit.getByLabel("내용", { exact: true }).fill("동네 커피와 빵");
  await edit.getByLabel("금액", { exact: true }).fill("9300");
  await edit.getByRole("button", { name: "저장하기", exact: true }).tap();
  await expect(edit).toBeHidden();

  await page.reload();
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("동네 커피와 빵");
  await expect(row).toContainText("9,300");

  await row.tap();
  await edit.getByRole("button", { name: "삭제", exact: true }).tap();
  await expect(edit.getByText("이 거래를 삭제할까요?", { exact: true })).toBeVisible();
  await edit.getByRole("button", { name: "삭제", exact: true }).tap();
  await expect(edit).toBeHidden();
  await expect(row).toHaveCount(0);
  expect(await account.rows("transactions")).toEqual([]);
  await page.reload();
  await expect(page.getByText("아직 기록한 거래가 없어요", { exact: true })).toBeVisible();
});

test("모바일에서 일정을 추가하고 고친 시간과 삭제가 새로고침 뒤에도 남는다", async ({ page, account }) => {
  await signIn(page, account, "/dashboard/calendar");
  const create = page.getByRole("dialog", { name: "새 일정", exact: true });
  const edit = page.getByRole("dialog", { name: "일정 수정", exact: true });
  const row = page.getByRole("main").getByRole("button", { name: /치과/ });

  await addButton(page, "일정 추가").tap();
  await create.getByLabel("제목", { exact: true }).fill("치과 예약");
  await create.getByRole("button", { name: "추가하기", exact: true }).tap();
  await expect(create).toBeHidden();

  await row.tap();
  await edit.getByLabel("제목", { exact: true }).fill("치과 정기 검진");
  await edit.getByLabel("시작", { exact: true }).fill("16:30");
  await edit.getByLabel("끝", { exact: true }).fill("17:10");
  await edit.getByRole("button", { name: "저장하기", exact: true }).tap();
  await expect(edit).toBeHidden();

  await page.reload();
  await expect(row).toContainText("치과 정기 검진");
  await row.tap();
  await expect(edit.getByLabel("시작", { exact: true })).toHaveValue("16:30");
  await expect(edit.getByLabel("끝", { exact: true })).toHaveValue("17:10");
  await edit.getByRole("button", { name: "삭제", exact: true }).tap();
  await expect(edit.getByText("이 일정을 삭제할까요?", { exact: true })).toBeVisible();
  await edit.getByRole("button", { name: "삭제", exact: true }).tap();
  await expect(edit).toBeHidden();
  await expect(row).toHaveCount(0);
  expect(await account.rows("calendar_events")).toEqual([]);
  await page.reload();
  await expect(page.getByText("일정이 없어요", { exact: true })).toBeVisible();
});

test("모바일에서 메모를 쓰고 나가면 저장되고 새로고침과 삭제가 반영된다", async ({ page, account }) => {
  await signIn(page, account, "/dashboard/memo");
  const memo = page.getByRole("dialog", { name: "메모 편집", exact: true });
  const title = memo.getByRole("textbox", { name: "메모 제목", exact: true });
  const body = memo.getByLabel("메모 본문", { exact: true });
  const row = page.getByRole("main").getByRole("button", { name: /이사 준비/ });

  await page.getByRole("button", { name: "새 메모", exact: true }).tap();
  await expect(title).toHaveValue("제목 없는 메모");
  await title.fill("이사 준비");
  await body.fill("전입 신고와 인터넷 이전");
  // 나가기 전에 남은 입력을 저장한다.
  await memo.getByRole("button", { name: "뒤로", exact: true }).tap();
  await expect(memo).toBeHidden();
  await expect(row).toBeVisible();

  await page.reload();
  await row.tap();
  await expect(title).toHaveValue("이사 준비");
  await expect(body).toContainText("전입 신고와 인터넷 이전");

  page.once("dialog", (confirm) => confirm.accept());
  await memo.getByRole("button", { name: "메모 삭제", exact: true }).tap();
  await expect(memo).toBeHidden();
  await expect(row).toHaveCount(0);
  expect(await account.rows("notes")).toEqual([]);
  await page.reload();
  await expect(page.getByText("메모가 없어요", { exact: true })).toBeVisible();
});

test("모바일에서 정기구독을 추가하고 고친 금액과 삭제가 새로고침 뒤에도 남는다", async ({ page, account }) => {
  await signIn(page, account, "/dashboard/subs");
  const create = page.getByRole("dialog", { name: "새 구독", exact: true });
  const edit = page.getByRole("dialog", { name: "구독 수정", exact: true });
  // 결제일이 가까우면 "다가오는 결제"에도 같은 구독이 나온다.
  const row = page.getByRole("region", { name: "전체 구독", exact: true }).getByRole("button", { name: /영어 회화/ });

  await addButton(page, "구독 추가").tap();
  await create.getByLabel("서비스 이름", { exact: true }).fill("영어 회화");
  await create.getByLabel("한 달 결제 금액", { exact: true }).fill("9900");
  await create.getByLabel("결제일", { exact: true }).selectOption({ label: "매월 15일" });
  await create.getByRole("button", { name: "추가하기", exact: true }).tap();
  await expect(create).toBeHidden();
  await expect(row).toContainText("9,900");
  await expect(row).toContainText("매월 15일");

  await row.tap();
  await edit.getByLabel("한 달 결제 금액", { exact: true }).fill("12900");
  await edit.getByRole("button", { name: "저장하기", exact: true }).tap();
  await expect(edit).toBeHidden();

  await page.reload();
  await expect(row).toContainText("12,900");
  await expect(row).toContainText("매월 15일");
  await row.tap();
  await edit.getByRole("button", { name: "삭제", exact: true }).tap();
  await expect(edit.getByText("목록에서 지울까요?", { exact: true })).toBeVisible();
  await edit.getByRole("button", { name: "삭제", exact: true }).tap();
  await expect(edit).toBeHidden();
  await expect(row).toHaveCount(0);
  expect(await account.rows("subscriptions")).toEqual([]);
  await page.reload();
  await expect(page.getByText("아직 구독이 없어요", { exact: true })).toBeVisible();
});
