import { cardWindow } from "./support/card-window";
import { KEYS } from "./support/env";
import { expect, signIn, test } from "./support/fixtures";

const ACCOUNT = "/dashboard/settings?tab=account";
const MONTHLY_PRICE = 3900;

test("Pro 체험을 시작해 카드를 바꾸고, 첫 결제 내역을 본 뒤 해지한다", async ({ page, account, isMobile }) => {
  const card = cardWindow(page);
  const notice = (text: string) => page.getByRole("status").filter({ hasText: text });
  const history = page.getByRole("region", { name: "결제 내역", exact: true });

  await signIn(page, account, ACCOUNT);
  await expect(history.getByText("아직 결제 내역이 없어요", { exact: true })).toBeVisible();

  await test.step("카드 등록을 취소하면 아무 일도 일어나지 않는다", async () => {
    if (isMobile) await page.getByRole("button", { name: /^Pro로 업그레이드/ }).click();
    const plans = page.getByRole("radiogroup", { name: "결제 주기", exact: true });
    // 라디오는 화면에서 숨겨져 있어 사용자처럼 라벨을 누른다.
    await plans.getByText("월간", { exact: true }).click();
    await expect(plans.getByRole("radio", { name: /^월간/ })).toBeChecked();
    const start = page.getByRole("button", { name: "3일 무료 체험 시작", exact: true });
    await start.click();
    await card.cancel();
    await expect(start).toBeEnabled();
    expect(await account.billing()).toMatchObject({ plan: "free", cards: [], charges: [] });
    await start.click();
  });

  await test.step("카드를 등록하면 결제 없이 Pro 체험이 시작된다", async () => {
    await card.register();
    await expect(notice("Dayflow Pro를 시작했어요.")).toBeVisible();
    await page.goto(ACCOUNT);
    await expect(page.getByText("월간 구독 · 무료 체험 중", { exact: true })).toBeVisible();
    await expect(page.getByText(/에 ₩3,900 결제 예정$/)).toBeVisible();
    await expect(page.getByText("결제 카드 현대 신용카드 (끝번호 001*)", { exact: true })).toBeVisible();
    expect(await account.billing()).toMatchObject({ plan: "pro", subscription: { status: "trialing" }, charges: [] });
  });

  await test.step("카드를 바꾸면 새 카드만 남고 결제하지 않는다", async () => {
    await page.getByRole("button", { name: "카드 변경", exact: true }).click();
    await card.register();
    await expect(notice("결제 카드를 바꿨어요.")).toBeVisible();
    await expect(page.getByText("결제 카드 신한 체크카드 (끝번호 002*)", { exact: true })).toBeVisible();
    expect(await account.billing()).toMatchObject({
      subscription: { status: "trialing" },
      cards: [{ deleted: true }, { deleted: false }],
      charges: [],
    });
  });

  await test.step("체험이 끝나면 새 카드로 한 번 결제하고 결제 내역에 보인다", async () => {
    await account.makeDue();
    const runBilling = () => page.request.get("/api/cron/billing", { headers: { Authorization: `Bearer ${KEYS.cron}` } });
    expect(await (await runBilling()).json()).toMatchObject({ paid: 1, failed: 0, errors: 0 });
    // 같은 날 청구 작업이 또 돌아도 다시 결제하지 않는다.
    expect(await (await runBilling()).json()).toMatchObject({ paid: 0, errors: 0 });
    const { cards, charges } = await account.billing();
    expect(charges).toEqual([expect.objectContaining({ amount: MONTHLY_PRICE, billingKey: cards[1].billingKey })]);

    await page.reload();
    await expect(page.getByText("월간 구독", { exact: true })).toBeVisible();
    const payments = history.getByRole("listitem");
    await expect(payments).toHaveCount(1);
    await expect(payments).toContainText("결제 완료");
    await expect(payments).toContainText("Pro 월간");
    await expect(payments).toContainText("₩3,900");
    await expect(payments.getByRole("link", { name: /결제 영수증, 새 창$/ })).toHaveAttribute("href", /^https:\/\/dashboard\.tosspayments\.com\//);
  });

  await test.step("해지하면 카드를 지우고 남은 기간은 Pro 를 유지한다", async () => {
    await page.getByRole("button", { name: "구독 해지", exact: true }).click();
    await page.getByRole("group", { name: "구독 해지 확인", exact: true }).getByRole("button", { name: "해지하기", exact: true }).click();
    const canceled = page.getByText("해지했어요", { exact: true });
    await expect(canceled).toBeVisible();
    await page.reload();
    await expect(canceled).toBeVisible();
    await expect(page.getByText(/까지 Pro를 쓸 수 있고, 더 결제되지 않아요\.$/)).toBeVisible();
    await expect(history.getByRole("listitem")).toHaveCount(1);
    expect(await account.billing()).toMatchObject({
      plan: "pro",
      subscription: { status: "canceled", billing_key: null, next_charge_at: null },
      cards: [{ deleted: true }, { deleted: true }],
      charges: [{ amount: MONTHLY_PRICE }],
    });
  });

  await page.getByRole("button", { name: "로그아웃", exact: true }).click();
  await expect(page).toHaveURL((url) => url.pathname === "/login");
});
