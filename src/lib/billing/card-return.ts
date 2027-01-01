// 결제창에서 돌아온 결과를 읽는다. PC(브라우저)와 모바일(서버 라우트)이 같은 규칙을 쓴다.

/** 결제창에서 돌아올 주소. 포트원은 customerKey 를 붙여 주지 않아 미리 넣는다. */
export function cardReturnUrl(confirmUrl: string, customerKey: string): string {
  const url = new URL(confirmUrl);
  url.searchParams.set("customerKey", customerKey);
  return url.href;
}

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

/** confirm 주소의 쿼리. billingKey 가 서비스의 authKey 가 된다. */
export function readCardReturn(params: URLSearchParams): { ok: true; authKey: string; customerKey: string } | { ok: false; code: string } {
  const code = params.get("code");
  // 포트원은 실패해도 billingKey 를 함께 붙이므로 code 를 먼저 본다.
  if (code) {
    return { ok: false, code: portoneFailureCode({ code, message: params.get("message"), pgMessage: params.get("pgMessage") }) };
  }
  const authKey = params.get("billingKey") ?? "";
  const customerKey = params.get("customerKey") ?? "";
  return !authKey || authKey.length > 300 || !customerKey || customerKey.length > 255
    ? { ok: false, code: "INVALID_REQUEST" }
    : { ok: true, authKey, customerKey };
}
