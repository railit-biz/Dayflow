import { expect, type Page } from "playwright/test";
import { KEYS } from "./env";

export const TOSS_SDK_HOST = "js.tosspayments.com";

/**
 * 토스 브라우저 SDK 대신 내려 주는 스크립트. 카드 정보 입력 대신 버튼 두 개만 있는 창을 띄운다.
 * 등록하면 실제 SDK 처럼 successUrl 에 customerKey 와 authKey 를 붙여 이동하고, 닫으면 USER_CANCEL 로 끝난다.
 */
export const TOSS_SDK_SCRIPT = `
window.TossPayments = (clientKey) => ({
  payment: ({ customerKey }) => ({
    requestBillingAuth: ({ method, successUrl, failUrl }) => new Promise((resolve, reject) => {
      const fail = (code) => reject(Object.assign(new Error(code), { code }));
      if (clientKey !== ${JSON.stringify(KEYS.tossClient)} || method !== "CARD" || !customerKey) return fail("INVALID_REQUEST");
      if (new URL(successUrl).origin !== location.origin || new URL(failUrl).origin !== location.origin) return fail("INVALID_URL");

      const card = document.createElement("div");
      card.setAttribute("role", "dialog");
      card.setAttribute("aria-label", "가짜 카드 등록창");
      card.style.cssText = "position:fixed;inset:0;z-index:2147483647;background:white";
      const button = (label, onClick) => {
        const element = document.createElement("button");
        element.textContent = label;
        element.addEventListener("click", onClick);
        card.append(element);
      };
      button("카드 등록", () => {
        const url = new URL(successUrl);
        url.searchParams.set("customerKey", customerKey);
        url.searchParams.set("authKey", "e2e-auth-" + crypto.randomUUID());
        location.assign(url);
      });
      button("등록 취소", () => { card.remove(); fail("USER_CANCEL"); });
      document.body.append(card);
    }),
  }),
});
`;

export function cardWindow(page: Page) {
  const dialog = page.getByRole("dialog", { name: "가짜 카드 등록창", exact: true });
  return {
    async register() {
      await dialog.getByRole("button", { name: "카드 등록", exact: true }).click();
    },
    async cancel() {
      await dialog.getByRole("button", { name: "등록 취소", exact: true }).click();
      await expect(dialog).toBeHidden();
    },
  };
}
