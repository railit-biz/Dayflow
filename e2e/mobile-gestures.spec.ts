import { expect, test, type Locator, type Page } from "playwright/test";

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});

/** 거래를 하나 기록하고 내역의 행을 돌려준다. 이름이 비슷한 수정·삭제 버튼은 뺀다. */
async function recordTxn(page: Page, name: string) {
  await page.goto("/dashboard/txns");
  const tabs = page.getByRole("navigation", { name: "탭", exact: true });
  await tabs.getByRole("button", { name: "거래 기록하기" }).tap();
  const quick = page.getByRole("dialog", { name: "빠른 기록" });
  await quick.getByLabel("한 줄 기록").fill(`${name} 4800`);
  await quick.getByRole("button", { name: "저장하기", exact: true }).tap();
  await expect(quick).toBeHidden();

  const ledger = page.getByRole("region", { name: "내역", exact: true });
  const row = ledger.getByRole("button", { name: new RegExp(`${name}(?!.*(수정|삭제)$)`) });
  await row.scrollIntoViewIfNeeded();
  return { row, remove: ledger.getByRole("button", { name: new RegExp(`${name}.*삭제$`) }) };
}

/** 왼쪽으로 distance 만큼 민다. end 가 false 면 손가락을 떼지 않는다. */
function swipeLeft(row: Locator, distance: number, end = true) {
  return row.evaluate((element, { distance, end }) => {
    const sendTouch = (type: string, clientX: number) => {
      const touch = new Touch({ identifier: 1, target: element, clientX, clientY: 100 });
      element.dispatchEvent(new TouchEvent(type, {
        bubbles: true,
        touches: type === "touchend" ? [] : [touch],
        changedTouches: [touch],
      }));
    };
    sendTouch("touchstart", 380);
    sendTouch("touchmove", 380 - distance);
    if (end) sendTouch("touchend", 380 - distance);
  }, { distance, end });
}

/** 삭제 확인이 뜨면 답한다. 확인이 뜬 동안 화면이 멈추므로 동작을 기다리지 않고 먼저 답한다. */
async function answerDelete(page: Page, act: () => Promise<unknown>, accept: boolean) {
  const [dialog, acting] = await Promise.all([
    page.waitForEvent("dialog"),
    Promise.resolve({ done: act() }),
  ]);
  expect(dialog.message()).toContain("이 거래를 삭제할까요?");
  await (accept ? dialog.accept() : dialog.dismiss());
  await acting.done;
}

const leftOf = (row: Locator) => row.evaluate((element) => element.getBoundingClientRect().x);

test("거래를 끝까지 밀다가 터치가 취소되면 원래 행으로 돌아온다", async ({ page }) => {
  const { row } = await recordTxn(page, "모바일 스와이프 확인");
  const originalX = await leftOf(row);
  await swipeLeft(row, 560, false);
  await expect.poll(() => leftOf(row)).toBeLessThan(originalX - 150);
  await row.dispatchEvent("touchcancel");
  await expect.poll(() => leftOf(row)).toBeCloseTo(originalX, 0);
  await row.tap();
  await expect(page.getByRole("dialog", { name: "거래 수정" })).toBeVisible();
});

test("밀어서 삭제할 때 확인을 취소하면 거래가 남고 승인하면 지워진다", async ({ page }) => {
  const { row, remove } = await recordTxn(page, "모바일 삭제 확인");
  const originalX = await leftOf(row);

  await test.step("삭제 버튼을 누르고 취소", async () => {
    await swipeLeft(row, 120);
    await expect.poll(() => leftOf(row)).toBeCloseTo(originalX - 152, 0);
    await answerDelete(page, () => remove.tap(), false);
    await expect.poll(() => leftOf(row)).toBeCloseTo(originalX, 0);
  });

  await test.step("끝까지 밀고 취소", async () => {
    await answerDelete(page, () => swipeLeft(row, 560), false);
    await expect.poll(() => leftOf(row)).toBeCloseTo(originalX, 0);
    await expect(row).toHaveCount(1);
  });

  await test.step("끝까지 밀고 승인", async () => {
    await answerDelete(page, () => swipeLeft(row, 560), true);
    await expect(row).toHaveCount(0);
  });
});
