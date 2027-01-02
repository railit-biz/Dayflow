import { SESSION_COOKIE } from "./flow";

interface SignOutClient {
  signOut(): Promise<{ error: unknown }>;
}

/** 이 브라우저의 세션 쿠키를 지우고 로그인 화면을 새로 연다. */
function forgetSession() {
  for (const cookie of document.cookie.split(";")) {
    const name = cookie.split("=", 1)[0].trim();
    if (SESSION_COOKIE.test(name)) document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax`;
  }
  window.location.replace("/login");
}

/**
 * 로그아웃. 통신·서버 오류면 Supabase 는 세션을 지우지 않고 오류만 돌려준다(scope 를 local 로 해도 같다).
 * 함께 쓰는 기기에 로그인이 남지 않게 이 브라우저에서는 꼭 지운다.
 */
export async function endSession(auth: SignOutClient, forget: () => void = forgetSession): Promise<void> {
  const failed = await auth.signOut().then(({ error }) => Boolean(error), () => true);
  if (failed) forget();
}
