// 포트원 결제창. 스크립트와 화면 이동을 흉내 내 결과를 어디로 보내는지만 본다.
import assert from "node:assert/strict";
import test from "node:test";
import { kakaopayReturnUrl, portoneFailureCode } from "@/lib/billing/card-return";
import { openCardWindow, type CardWindow } from "@/lib/billing/client";

const returnUrl = kakaopayReturnUrl("https://dayflow.invalid/api/billing/confirm?billing=year&ticket=t1", "customer=1");
const card: CardWindow = {
  customerKey: "customer=1", customerEmail: null, successUrl: "https://dayflow.invalid/x", failUrl: "https://dayflow.invalid/y",
  portone: {
    storeId: "store", channelKey: "channel", billingKeyMethod: "EASY_PAY", issueId: "card1", issueName: "Dayflow Pro",
    customer: { customerId: "customer=1" }, redirectUrl: returnUrl, windowType: { pc: "IFRAME", mobile: "REDIRECTION" },
  },
};

/** answer 가 "blocked" 면 스크립트를 받지 못한다. */
async function open(answer: unknown) {
  const moved: string[] = [];
  const scripts: string[] = [];
  const asked: unknown[] = [];
  const PortOne = {
    requestIssueBillingKey: async (request: unknown) => {
      asked.push(request);
      if (answer instanceof Error) throw answer;
      return answer;
    },
  };
  const window: Record<string, unknown> = { location: { assign: (url: string) => moved.push(url) } };
  const script = { src: "", onload() {}, onerror() {}, remove: () => scripts.push("removed") };
  const document = {
    createElement: () => script,
    head: {
      append: () => {
        scripts.push(script.src);
        if (answer === "blocked") return script.onerror();
        window.PortOne = PortOne;
        script.onload();
      },
    },
  };
  Object.assign(globalThis, { window, document });
  try {
    const code = await openCardWindow(card).then(() => null, (error: { code: string }) => error.code);
    return { code, moved, scripts, asked };
  } finally {
    Reflect.deleteProperty(globalThis, "window");
    Reflect.deleteProperty(globalThis, "document");
  }
}

test("PC 에서 받은 빌링키를 confirm 주소로 넘긴다", async () => {
  const { code, moved, scripts, asked } = await open({ billingKey: "billing-key-1" });
  assert.equal(code, null);
  assert.deepEqual(scripts, ["https://cdn.portone.io/v2/browser-sdk.js"]);
  assert.deepEqual(asked, [card.portone]);
  assert.equal(moved.length, 1);
  const url = new URL(moved[0]);
  assert.equal(url.pathname, "/api/billing/confirm");
  assert.deepEqual(Object.fromEntries(url.searchParams), {
    billing: "year", ticket: "t1", customerKey: "customer=1", via: "kakaopay", billingKey: "billing-key-1",
  });
});

test("닫거나 실패하면 빌링키가 함께 와도 이동하지 않는다", async () => {
  for (const [answer, expected] of [
    [{ billingKey: "billing-key-1", code: "X", message: "사용자가 빌링키 발급을 취소하였습니다." }, "USER_CANCEL"],
    [{ billingKey: "billing-key-1", code: "PG_PROVIDER_ERROR", message: "한도 초과" }, "CARD_WINDOW_FAILED"],
    [{ billingKey: "" }, "CARD_WINDOW_FAILED"],
    [undefined, "CARD_WINDOW_FAILED"],
    [Object.assign(new Error("bad request"), { code: "BadRequest" }), "CARD_WINDOW_FAILED"],
    ["blocked", "SDK_LOAD_FAILED"],
  ] as const) {
    const { code, moved, scripts } = await open(answer);
    assert.equal(code, expected);
    assert.deepEqual(moved, []);
    assert.equal(scripts.includes("removed"), answer === "blocked");
  }
});

test("취소가 아닌 실패를 취소로 숨기지 않는다", () => {
  assert.equal(portoneFailureCode({ code: "PORTONE_ERROR", message: "가맹점 계약이 취소되었습니다" }), "CARD_WINDOW_FAILED");
  assert.equal(portoneFailureCode({ code: "X", pgMessage: "사용자가 결제를 취소하셨습니다" }), "USER_CANCEL");
});
