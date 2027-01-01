import type { BrowserContext, Page } from "playwright/test";
import { BACKEND_URL, KEYS } from "./env";

const SDK_URL = "https://cdn.portone.io/v2/browser-sdk.js";
/** 모바일이 옮겨 가는 결제사 화면. 앱과 다른 사이트라 돌아올 때 세션 쿠키가 실제처럼 오가는지도 확인된다. */
const WINDOW_URL = `${BACKEND_URL}/e2e-kakaopay`;

/** 등록 대신 버튼 두 개만 있는 창. 결제하지 않고 빌링키만 만든다. */
const DIALOG = `
const openKakaopay = (customerKey, done) => {
  const dialog = document.createElement("div");
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-label", "가짜 카카오페이 등록창");
  dialog.style.cssText = "position:fixed;inset:0;z-index:2147483647;background:white";
  const button = (label, onClick) => {
    const element = document.createElement("button");
    element.textContent = label;
    element.addEventListener("click", async () => { const result = await onClick(); dialog.remove(); done(result); });
    dialog.append(element);
  };
  button("카카오페이 등록", async () => {
    const response = await fetch(${JSON.stringify(`${BACKEND_URL}/__test/portone/billing-keys`)}, { method: "POST", body: JSON.stringify({ customerKey }) });
    return await response.json();
  });
  // 실제 SDK 는 실패해도 billingKey 를 함께 준다. 취소 코드는 문서에 없어 일반 실패 코드를 쓰고 문구로 알아보는지 본다.
  button("등록 취소", () => ({ billingKey: "", code: "FAILURE_TYPE_PG", message: "사용자가 빌링키 발급을 취소하였습니다." }));
  document.body.append(dialog);
};
`;

/** 포트원 브라우저 SDK 대신 내려 주는 스크립트. PC 는 창을 띄워 Promise 로 답하고, 모바일은 결제사 화면으로 옮긴다. */
const SDK_SCRIPT = `
window.PortOne = (() => {
  ${DIALOG}
  return {
    requestIssueBillingKey: async (request) => {
      const fail = (message) => { throw Object.assign(new Error(message), { code: "INVALID_REQUEST" }); };
      const { storeId, channelKey, billingKeyMethod, issueId, issueName, customer, redirectUrl, windowType } = request;
      if (storeId !== ${JSON.stringify(KEYS.portoneStore)} || channelKey !== ${JSON.stringify(KEYS.portoneChannel)}) fail("상점·채널");
      if (billingKeyMethod !== "EASY_PAY" || !issueId || !issueName || !customer?.customerId) fail("필수 값");
      if (windowType?.pc !== "IFRAME" || windowType?.mobile !== "REDIRECTION") fail("카카오페이가 지원하지 않는 창");
      if (new URL(redirectUrl).origin !== location.origin) fail("돌아올 주소");
      if (navigator.maxTouchPoints === 0) return new Promise((resolve) => openKakaopay(customer.customerId, resolve));
      location.assign(${JSON.stringify(WINDOW_URL)} + "?" + new URLSearchParams({ customerKey: customer.customerId, redirectUrl }));
      return new Promise(() => {});
    },
  };
})();
`;

const WINDOW_PAGE = `<!doctype html><html lang="ko"><meta charset="utf-8"><title>가짜 카카오페이</title><body><script>
${DIALOG}
const params = new URLSearchParams(location.search);
openKakaopay(params.get("customerKey"), (result) => {
  const url = new URL(params.get("redirectUrl"));
  for (const [name, value] of Object.entries(result)) url.searchParams.set(name, value);
  location.assign(url);
});
</script></body></html>`;

export async function routePortoneWindow(context: BrowserContext) {
  await context.route(SDK_URL, (route) => route.fulfill({ contentType: "text/javascript; charset=utf-8", body: SDK_SCRIPT }));
  await context.route((url) => url.href.startsWith(`${WINDOW_URL}?`), (route) =>
    route.fulfill({ contentType: "text/html; charset=utf-8", body: WINDOW_PAGE }));
}

export function kakaopayWindow(page: Page) {
  const dialog = page.getByRole("dialog", { name: "가짜 카카오페이 등록창", exact: true });
  const press = (name: string) => dialog.getByRole("button", { name, exact: true }).click();
  return { dialog, register: () => press("카카오페이 등록"), cancel: () => press("등록 취소") };
}
