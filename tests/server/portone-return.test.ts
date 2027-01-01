// 포트원 결제창에서 돌아온 주소(모바일 쿼리와 PC 이동이 같은 모양)를 라우트가 어떻게 받는지 본다.
import assert from "node:assert/strict";
import test from "node:test";
import { GET as confirm } from "../../app/api/billing/confirm/route";
import { createCardConfirmHandler, createCardPrepareHandler } from "@/lib/billing/card-change";
import { PORTONE_KEYS } from "@/lib/billing/portone";

const origin = "https://dayflow.invalid";
const account = { userId: "user-1", email: "local@example.invalid" };
const settings = `${origin}/dashboard/settings?tab=account`;
const canceled = `code=X&message=${encodeURIComponent("사용자가 빌링키 발급을 취소하였습니다.")}`;

test.afterEach(() => { for (const key of PORTONE_KEYS) delete process.env[key]; });

test("가입: code 가 있으면 빌링키가 함께 와도 결제 설정을 읽기 전에 실패로 돌려보낸다", async () => {
  const at = async (query: string) =>
    (await confirm(new Request(`${origin}/api/billing/confirm?billing=month&ticket=t&customerKey=c&via=kakaopay${query}`))).headers.get("location");
  assert.equal(await at(`&billingKey=secret-key&${canceled}`), `${origin}/dashboard?billing=failed&code=USER_CANCEL&via=kakaopay`);
  assert.equal(await at("&code=PG_PROVIDER_ERROR"), `${origin}/dashboard?billing=failed&code=CARD_WINDOW_FAILED&via=kakaopay`);
  assert.equal(await at(""), `${origin}/dashboard?billing=failed&code=INVALID_REQUEST&via=kakaopay`);
});

test("카드 변경: 결제창 값에 돌아올 주소를 싣고, 그 주소로 온 빌링키를 authKey 로 넘긴다", async () => {
  const received: unknown[] = [];
  const deps = {
    getService: () => ({
      prepareCardChange: async () => ({ ok: true, customerKey: "customer=1", ticket: "t1" }) as const,
      changeCard: async (_userId: string, input: unknown) => { received.push(input); return { ok: true } as const; },
    }),
    loadAccount: async () => account,
  };
  const prepare = async () =>
    (await createCardPrepareHandler(deps)(new Request(`${origin}/api/billing/card/prepare`, { method: "POST", headers: { origin } }))).json();

  assert.equal("portone" in (await prepare()), false, "포트원 키가 없으면 토스 값만 준다");
  for (const key of PORTONE_KEYS) process.env[key] = `value-of-${key}`;
  const { portone } = await prepare();
  assert.deepEqual(portone.customer, { customerId: "customer=1", email: account.email });
  assert.doesNotMatch(JSON.stringify(portone), /SECRET/);

  const back = createCardConfirmHandler(deps);
  const ok = await back(new Request(`${portone.redirectUrl}&billingKey=billing-key-1`));
  assert.deepEqual(received, [{ authKey: "billing-key-1", customerKey: "customer=1", ticket: "t1" }]);
  assert.equal(ok.status, 303);
  assert.equal(ok.headers.get("location"), `${settings}&card=changed&via=kakaopay`);

  const closed = await back(new Request(`${portone.redirectUrl}&billingKey=billing-key-1&${canceled}`));
  assert.equal(closed.headers.get("location"), `${settings}&card=failed&code=USER_CANCEL&via=kakaopay`);
  assert.equal(received.length, 1);
});
