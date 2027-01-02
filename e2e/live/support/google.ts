// 구글 OAuth 와 Calendar API 흉내. 동의 화면은 브라우저에서 routeGoogleConsent 가 대신 그린다.
import { createHash, randomUUID } from "node:crypto";
import type { BrowserContext } from "playwright/test";
import { KEYS } from "./env";
import { ApiError, Unsupported } from "./errors";

const CONSENT_URL = "https://accounts.google.com/o/oauth2/v2/auth";

export class FakeGoogle {
  /** 살아 있는 갱신 토큰 */
  private readonly tokens = new Set<string>();
  /** 구글이 답하지 않는 상태 */
  down = false;

  revokeAll() {
    this.tokens.clear();
  }

  handle(method: string, url: URL, headers: Headers, form: URLSearchParams): object {
    const path = url.pathname.slice("/google".length);
    if (path === "/token" && method === "POST") return this.token(form);
    if (path === "/revoke" && method === "POST") {
      this.tokens.delete(form.get("token") ?? "");
      return {};
    }
    if (method !== "GET" || !path.startsWith("/calendar/v3/")) throw new Unsupported("구글 주소");
    if (!this.tokens.has(headers.get("authorization")?.replace("Bearer access-", "") ?? "")) throw new ApiError(401, "401", "Invalid Credentials");
    if (this.down) throw new ApiError(503, "503", "Backend Error");
    if (path.endsWith("/users/me/calendarList")) return { items: [{ id: "primary@example.invalid", selected: true }, { id: "hidden@example.invalid" }] };
    if (!path.includes("/calendars/primary%40example.invalid/events")) throw new Unsupported("표시하지 않는 캘린더");
    // 서울의 오늘. 테스트 브라우저도 서울 시간이다.
    const today = new Date(Date.now() + 9 * 3_600_000).toISOString().slice(0, 10);
    const link = "https://www.google.com/calendar/event?eid=e2e";
    return {
      items: [
        { id: "1", summary: "구글 팀 회의", htmlLink: link, start: { dateTime: `${today}T10:00:00+09:00` }, end: { dateTime: `${today}T11:00:00+09:00` } },
        { id: "2", summary: "거절한 회의", start: { date: today }, end: { date: today }, attendees: [{ self: true, responseStatus: "declined" }] },
      ],
    };
  }

  private token(form: URLSearchParams) {
    if (form.get("client_id") !== KEYS.googleClient || form.get("client_secret") !== KEYS.googleSecret) throw new ApiError(401, "invalid_client", "client");
    if (form.get("grant_type") === "refresh_token") {
      const token = form.get("refresh_token") ?? "";
      if (!this.tokens.has(token)) throw new ApiError(400, "invalid_grant", "Token has been expired or revoked.");
      return { access_token: `access-${token}` };
    }
    // 동의 화면이 code 에 담아 준 challenge 로 PKCE 를 확인한다.
    const [challenge, scope] = JSON.parse(form.get("code") ?? "[]") as string[];
    if (createHash("sha256").update(form.get("code_verifier") ?? "").digest("base64url") !== challenge) throw new ApiError(400, "invalid_grant", "PKCE");
    const token = randomUUID();
    this.tokens.add(token);
    return { access_token: `access-${token}`, refresh_token: token, scope };
  }
}

const CONSENT_PAGE = `<!doctype html><html lang="ko"><meta charset="utf-8"><title>가짜 구글 동의</title><body><script>
const params = new URLSearchParams(location.search);
const back = (result) => {
  const url = new URL(params.get("redirect_uri"));
  for (const [name, value] of Object.entries({ state: params.get("state"), ...result })) url.searchParams.set(name, value);
  location.assign(url);
};
const button = (label, result) => {
  const element = document.createElement("button");
  element.textContent = label;
  element.addEventListener("click", () => back(result()));
  document.body.append(element);
};
const code = (scope) => ({ code: JSON.stringify([params.get("code_challenge"), scope]) });
button("모두 허용", () => code(params.get("scope")));
button("일부만 허용", () => code(params.get("scope").split(" ")[0]));
button("취소", () => ({ error: "access_denied" }));
</script></body></html>`;

export async function routeGoogleConsent(context: BrowserContext) {
  await context.route((url) => url.href.startsWith(`${CONSENT_URL}?`), (route) =>
    route.fulfill({ contentType: "text/html; charset=utf-8", body: CONSENT_PAGE }));
}
