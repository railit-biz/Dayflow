// 비밀번호 재확인을 서버에서도 확인하기 위한 판정. Deno API 를 쓰지 않아 Node 테스트에서도 읽는다.
//
// 화면(DeleteAccountModal)은 비밀번호가 있는 사용자에게 signInWithPassword 를 한 번 더 부른 뒤 이 함수를 호출한다.
// 그때 새로 받은 토큰의 amr 에는 방금 한 비밀번호 로그인 시각이 있다. 토큰을 갱신해도 이 시각은 바뀌지 않는다.

/** 비밀번호를 확인한 뒤 삭제를 허용하는 시간. */
export const REAUTH_WINDOW_SECONDS = 5 * 60;

/**
 * 비밀번호 재확인이 필요한 사용자인지. 화면의 판별(src/lib/auth/hasPassword.ts)과 같아야 한다.
 * Google 로만 가입한 사용자는 비밀번호가 없어 대상이 아니다. 인증 수단을 알 수 없으면 필요하다고 본다.
 */
export function needsPasswordCheck(
  identities: ReadonlyArray<{ provider?: string | null }> | null | undefined,
): boolean {
  const providers = (identities ?? []).map(({ provider }) => provider).filter(Boolean);
  return providers.length === 0 || providers.includes("email");
}

/** 이미 서버가 검증한 access token 에서 최근 비밀번호 로그인이 있었는지 본다. 읽을 수 없으면 false. */
export function hasRecentPasswordLogin(token: string, nowSeconds = Date.now() / 1000): boolean {
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const { amr } = JSON.parse(atob(payload)) as { amr?: unknown };
    return Array.isArray(amr) && amr.some((entry) =>
      entry?.method === "password" && typeof entry.timestamp === "number"
      && Math.abs(nowSeconds - entry.timestamp) <= REAUTH_WINDOW_SECONDS);
  } catch {
    return false;
  }
}
