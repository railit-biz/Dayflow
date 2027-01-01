// 포트원(카카오페이)으로 결제받을 때의 흐름. billing.spec.ts 와 같은 빌드를 포트원 키로 띄운 서버에서 돈다.
// PC 는 화면 위의 창에서, 모바일은 결제사 화면으로 옮겨 갔다가 돌아와 등록한다.
import { KEYS, PORTONE_APP_URL } from "./support/env";
import { expect, signIn, test } from "./support/fixtures";
import { kakaopayWindow } from "./support/portone-window";

const ACCOUNT = "/dashboard/settings?tab=account";
const MONTHLY_PRICE = 3900;

test.use({ baseURL: PORTONE_APP_URL });

test("카카오페이로 Pro 체험을 시작해 결제 수단을 바꾸고, 첫 결제 내역을 본 뒤 해지한다", async ({ page, account, isMobile }) => {
  const kakaopay = kakaopayWindow(page);
  const notice = (text: string) => page.getByRole("status").filter({ hasText: text });
  const history = page.getByRole("region", { name: "결제 내역", exact: true });
  const start = page.getByRole("button", { name: "3일 무료 체험 시작", exact: true });
  const change = page.getByRole("button", { name: "결제 수단 변경", exact: true });
  const chooseMonthly = async () => {
    if (isMobile) await page.getByRole("button", { name: /^Pro로 업그레이드/ }).click();
    const plans = page.getByRole("radiogroup", { name: "결제 주기", exact: true });
    // 라디오는 화면에서 숨겨져 있어 사용자처럼 라벨을 누른다.
    await plans.getByText("월간", { exact: true }).click();
    await expect(plans.getByRole("radio", { name: /^월간/ })).toBeChecked();
  };
  /** 모바일만 앱을 떠나 결제사 화면으로 옮겨 간다. */
  const expectWindow = async () => {
    await expect(kakaopay.dialog).toBeVisible();
    expect(new URL(page.url()).origin === PORTONE_APP_URL).toBe(!isMobile);
  };

  await signIn(page, account, ACCOUNT);
  await expect(history.getByText("아직 결제 내역이 없어요", { exact: true })).toBeVisible();

  await test.step("카카오페이 등록을 취소하면 아무 일도 일어나지 않는다", async () => {
    await chooseMonthly();
    // 결제 전에 실제 결제 수단을 알린다.
    await expect(page.getByText(/^카카오페이로 결제해요\. 카카오페이를 등록해도 지금은 결제되지 않아요\./)).toBeVisible();
    await start.click();
    await expectWindow();
    await kakaopay.cancel();
    if (isMobile) {
      await expect(notice("카카오페이 등록을 취소했어요. 결제되지 않았어요.")).toBeVisible();
      await page.goto(ACCOUNT);
      await chooseMonthly();
    } else {
      await expect(kakaopay.dialog).toBeHidden();
      await expect(start).toBeEnabled();
    }
    expect(await account.billing()).toMatchObject({ plan: "free", cards: [], charges: [] });
  });

  await test.step("카카오페이를 등록하면 결제 없이 Pro 체험이 시작된다", async () => {
    await start.click();
    await expectWindow();
    await kakaopay.register();
    await expect(notice("Dayflow Pro를 시작했어요.")).toBeVisible();
    // 빌링키가 주소에 남지 않는다.
    await expect(page).toHaveURL(`${PORTONE_APP_URL}/dashboard`);
    await page.goto(ACCOUNT);
    await expect(page.getByText("월간 구독 · 무료 체험 중", { exact: true })).toBeVisible();
    await expect(page.getByText(/에 ₩3,900 결제 예정$/)).toBeVisible();
    await expect(page.getByText("결제 수단 카카오페이 · 현대카드", { exact: true })).toBeVisible();
    const state = await account.billing();
    expect(state).toMatchObject({ plan: "pro", subscription: { status: "trialing" }, cards: [{ deleted: false }], charges: [] });
    expect(state.subscription?.billing_key).toBe(state.cards[0].billingKey);
  });

  await test.step("결제 수단 변경을 취소하면 기존 결제 수단이 그대로다", async () => {
    await change.click();
    await expectWindow();
    await kakaopay.cancel();
    await expect(change).toBeEnabled();
    await expect(page).toHaveURL(PORTONE_APP_URL + ACCOUNT);
    await expect(page.getByText("결제 수단 카카오페이 · 현대카드", { exact: true })).toBeVisible();
    expect(await account.billing()).toMatchObject({ subscription: { status: "trialing" }, cards: [{ deleted: false }] });
  });

  await test.step("결제 수단을 바꾸면 새 등록만 남고 결제하지 않는다", async () => {
    await change.click();
    await expectWindow();
    await kakaopay.register();
    await expect(notice("결제 수단을 바꿨어요.")).toBeVisible();
    await expect(page).toHaveURL(PORTONE_APP_URL + ACCOUNT);
    await expect(page.getByText("결제 수단 카카오페이", { exact: true })).toBeVisible();
    const state = await account.billing();
    expect(state).toMatchObject({
      subscription: { status: "trialing" },
      cards: [{ deleted: true }, { deleted: false }],
      charges: [],
    });
    expect(state.subscription?.billing_key).toBe(state.cards[1].billingKey);
  });

  await test.step("체험이 끝나면 새 결제 수단으로 한 번 결제하고 결제 내역에 보인다", async () => {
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
    await expect(payments.getByRole("link", { name: /결제 영수증, 새 창$/ })).toHaveAttribute("href", /^https:\/\/pg-web\.kakao\.com\//);
  });

  await test.step("해지하면 카카오페이 등록을 지우고 남은 기간은 Pro 를 유지한다", async () => {
    await page.getByRole("button", { name: "구독 해지", exact: true }).click();
    await page.getByRole("group", { name: "구독 해지 확인", exact: true }).getByRole("button", { name: "해지하기", exact: true }).click();
    const canceled = page.getByText("해지했어요", { exact: true });
    await expect(canceled).toBeVisible();
    // 해지하면 등록된 결제 수단이 없어 서버가 알려 준 값으로만 카카오페이인지 안다.
    const again = page.getByText(/^다시 구독하면 카카오페이를 새로 등록하고/);
    await expect(again).toBeVisible();
    await page.reload();
    await expect(again).toBeVisible();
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
});
