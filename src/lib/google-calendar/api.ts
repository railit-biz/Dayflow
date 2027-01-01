// 구글 OAuth 와 Calendar API 호출. 응답 본문에는 토큰과 일정이 있으므로 오류에는 상태 번호만 남긴다.
import type { GoogleConfig } from "./config";
import type { GoogleEvent } from "./types";

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const OAUTH_URL = "https://oauth2.googleapis.com";
const API_URL = "https://www.googleapis.com/calendar/v3";
const CALENDAR_HOME = "https://calendar.google.com/";

/** 일정 읽기와, 어떤 캘린더를 표시하는지 읽기. 쓰기 권한은 받지 않는다. */
export const GOOGLE_SCOPES = [
  "https://www.googleapis.com/auth/calendar.events.readonly",
  "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
] as const;

const TIMEOUT_MS = 8_000;
const MAX_CALENDARS = 20;
const MAX_PAGES = 4;

/** 구글이 토큰을 거절했다. 다시 연결해야 한다. */
export class GoogleRevoked extends Error {}

export function googleAuthUrl(config: GoogleConfig, { redirectUri, state, challenge }: {
  redirectUri: string; state: string; challenge: string;
}): string {
  return `${AUTH_URL}?${new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: GOOGLE_SCOPES.join(" "),
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
    // 화면을 닫은 뒤에도 읽으려면 갱신 토큰이 필요하고, 구글은 동의를 다시 받을 때만 준다.
    access_type: "offline",
    prompt: "consent",
  })}`;
}

const post = (path: string, body: Record<string, string>) => fetch(OAUTH_URL + path, {
  method: "POST",
  headers: { "Content-Type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams(body),
  cache: "no-store",
  signal: AbortSignal.timeout(TIMEOUT_MS),
});

const text = (value: unknown) => (typeof value === "string" && value ? value : null);

/** 동의 화면에서 받은 code 를 갱신 토큰으로 바꾼다. 이용자가 권한을 일부만 골랐는지도 알려 준다. */
export async function exchangeCode(config: GoogleConfig, { code, verifier, redirectUri }: {
  code: string; verifier: string; redirectUri: string;
}): Promise<{ refreshToken: string; allScopes: boolean }> {
  const response = await post("/token", {
    client_id: config.clientId, client_secret: config.clientSecret, grant_type: "authorization_code",
    code, code_verifier: verifier, redirect_uri: redirectUri,
  });
  if (!response.ok) throw new Error(`google token ${response.status}`);
  const body = await response.json() as Record<string, unknown>;
  const refreshToken = text(body.refresh_token);
  if (!refreshToken) throw new Error("google token: no refresh token");
  const granted = new Set((text(body.scope) ?? "").split(" "));
  return { refreshToken, allScopes: GOOGLE_SCOPES.every((scope) => granted.has(scope)) };
}

async function accessToken(config: GoogleConfig, refreshToken: string): Promise<string> {
  const response = await post("/token", {
    client_id: config.clientId, client_secret: config.clientSecret, grant_type: "refresh_token", refresh_token: refreshToken,
  });
  const body = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (body.error === "invalid_grant") throw new GoogleRevoked();
  const token = response.ok && text(body.access_token);
  if (!token) throw new Error(`google refresh ${response.status}`);
  return token;
}

/** 구글 쪽 권한을 취소한다. 이미 취소된 토큰(400)도 취소된 것으로 본다. 확인하지 못하면 false. */
export async function revokeToken(refreshToken: string): Promise<boolean> {
  const response = await post("/revoke", { token: refreshToken }).catch(() => null);
  return response !== null && (response.ok || response.status === 400);
}

async function get<T>(token: string, path: string, params: Record<string, string>): Promise<T | null> {
  const response = await fetch(`${API_URL}${path}?${new URLSearchParams(params)}`, {
    headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.status === 401) throw new GoogleRevoked();
  // 목록을 읽은 사이에 지웠거나 공유가 끊긴 캘린더.
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`google calendar ${response.status}`);
  return await response.json() as T;
}

interface ApiTime { date?: string; dateTime?: string }
export interface ApiEvent {
  id?: string;
  status?: string;
  eventType?: string;
  summary?: string;
  location?: string;
  htmlLink?: string;
  start?: ApiTime;
  end?: ApiTime;
  attendees?: { self?: boolean; responseStatus?: string }[];
}

/** 화면에 보낼 일정으로 바꾼다. 취소됐거나 내가 거절했거나 근무 위치면 null. */
export function readEvent(calendarId: string, item: ApiEvent): GoogleEvent | null {
  const start = item.start?.date ?? item.start?.dateTime;
  const end = item.end?.date ?? item.end?.dateTime;
  if (!item.id || !start || !end || item.status === "cancelled" || item.eventType === "workingLocation") return null;
  if (item.attendees?.some(({ self, responseStatus }) => self && responseStatus === "declined")) return null;
  return {
    id: `${calendarId}/${item.id}`,
    title: item.summary?.trim() || "제목 없음",
    start, end,
    allDay: !!item.start?.date,
    ...(item.location && { place: item.location }),
    url: /^https:\/\/(www|calendar)\.google\.com\//.test(item.htmlLink ?? "") ? item.htmlLink! : CALENDAR_HOME,
  };
}

/** 구글에서 표시를 켜 둔 캘린더의 일정. from 과 to 는 시각(ISO)이다. */
export async function listEvents(config: GoogleConfig, refreshToken: string, from: string, to: string): Promise<GoogleEvent[]> {
  const token = await accessToken(config, refreshToken);
  const list = await get<{ items?: { id?: string; selected?: boolean }[] }>(token, "/users/me/calendarList", {
    minAccessRole: "reader", maxResults: "250", fields: "items(id,selected)",
  });
  const calendars = (list?.items ?? []).flatMap(({ id, selected }) => (id && selected ? [id] : [])).slice(0, MAX_CALENDARS);

  const events = await Promise.all(calendars.map(async (id) => {
    const found: GoogleEvent[] = [];
    let pageToken = "";
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const reply = await get<{ items?: ApiEvent[]; nextPageToken?: string }>(token, `/calendars/${encodeURIComponent(id)}/events`, {
        timeMin: from, timeMax: to, singleEvents: "true", orderBy: "startTime", maxResults: "250",
        fields: "items(id,status,eventType,summary,location,htmlLink,start,end,attendees(self,responseStatus)),nextPageToken",
        ...(pageToken && { pageToken }),
      });
      found.push(...(reply?.items ?? []).flatMap((item) => readEvent(id, item) ?? []));
      pageToken = reply?.nextPageToken ?? "";
      if (!pageToken) break;
    }
    return found;
  }));
  return events.flat();
}
