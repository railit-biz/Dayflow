// 결제 등록창에서 돌아온 결과를 읽는다. PC(브라우저)와 모바일(서버 라우트)이 같은 규칙을 쓴다.

/** 포트원 결제창에서 돌아올 주소. 토스는 customerKey 를 붙여 주지만 포트원은 붙이지 않아 미리 넣는다. */
export function kakaopayReturnUrl(successUrl: string, customerKey: string): string {
  const url = new URL(successUrl);
  url.searchParams.set("customerKey", customerKey);
  url.searchParams.set("via", "kakaopay");
  return url.href;
}

/** 결과 화면이 카드 대신 카카오페이로 안내하게 한다. */
export const isKakaopayReturn = (params: URLSearchParams) => params.get("via") === "kakaopay";

interface PortoneFailure {
  code?: string | null;
  message?: string | null;
  pgMessage?: string | null;
}

/** 취소 코드가 문서에 없어 문구로도 알아본다. 나머지는 우리 안내 문구로 바꾸려고 한 코드로 모은다. */
export function portoneFailureCode({ code, message, pgMessage }: PortoneFailure): "USER_CANCEL" | "CARD_WINDOW_FAILED" {
  return /CANCEL/i.test(code ?? "") || /사용자.*취소|결제\s*포기/.test(`${message ?? ""} ${pgMessage ?? ""}`)
    ? "USER_CANCEL"
    : "CARD_WINDOW_FAILED";
}

/** confirm 주소의 쿼리. 포트원의 billingKey 는 토스의 authKey 자리에 온다. */
export function readCardReturn(params: URLSearchParams): { ok: true; authKey: string; customerKey: string } | { ok: false; code: string } {
  const kakaopay = isKakaopayReturn(params);
  const code = params.get("code");
  // 포트원은 실패해도 billingKey 를 함께 붙이므로 code 를 먼저 본다.
  if (kakaopay && code) {
    return { ok: false, code: portoneFailureCode({ code, message: params.get("message"), pgMessage: params.get("pgMessage") }) };
  }
  const authKey = params.get(kakaopay ? "billingKey" : "authKey") ?? "";
  const customerKey = params.get("customerKey") ?? "";
  return !authKey || authKey.length > 300 || !customerKey || customerKey.length > 255
    ? { ok: false, code: "INVALID_REQUEST" }
    : { ok: true, authKey, customerKey };
}
