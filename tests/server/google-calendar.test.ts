import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test, { type TestContext } from "node:test";
import { readEvent, GOOGLE_SCOPES } from "@/lib/google-calendar/api";
import { googleConfigFromEnv } from "@/lib/google-calendar/config";
import { open, seal } from "@/lib/google-calendar/seal";
import type { ConnectionRow, GoogleDeps } from "@/lib/google-calendar/server";

const nodeRequire = createRequire(import.meta.url);
const serverOnly = nodeRequire.resolve("server-only");
nodeRequire.cache[serverOnly] ??= { id: serverOnly, filename: serverOnly, loaded: true, exports: {} } as NodeJS.Module;

const SITE = "https://dayflow.invalid";
const config = googleConfigFromEnv({
  GOOGLE_CALENDAR_CLIENT_ID: "client", GOOGLE_CALENDAR_CLIENT_SECRET: "secret", GOOGLE_CALENDAR_TOKEN_KEY: "ab".repeat(32),
})!;

async function setup(t: TestContext, google: (url: URL, body: URLSearchParams, token: string | null) => Response = () => Response.json({})) {
  const handlers = await import("@/lib/google-calendar/server");
  const rows = new Map<string, ConnectionRow>();
  const state = { userId: "user-1" as string | null, open: true, saveFails: false };
  const calls: string[] = [];
  t.mock.method(console, "error", () => {});
  t.mock.method(globalThis, "fetch", async (input: string | URL | Request, init?: RequestInit) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    calls.push(`${request.method} ${url.origin}${url.pathname}`);
    return google(url, new URLSearchParams(await request.text()), request.headers.get("authorization"));
  });
  const deps: GoogleDeps = {
    loadUserId: async () => state.userId,
    open: () => state.open ? {
      config,
      store: {
        get: async (id) => rows.get(id) ?? null,
        save: async (id, refreshToken) => {
          if (state.saveFails) throw new Error("db down");
          rows.set(id, { refreshToken, broken: false });
        },
        markBroken: async (id, refreshToken) => { if (rows.get(id)?.refreshToken === refreshToken) rows.set(id, { refreshToken, broken: true }); },
        remove: async (id) => { const row = rows.get(id) ?? null; rows.delete(id); return row; },
      },
    } : null,
  };
  const request = (path: string, init?: RequestInit) => new Request(`${SITE}/api/google-calendar${path}`, init);
  const connect = async () => {
    const response = await handlers.createConnectHandler(deps)(request("/connect", { method: "POST", headers: { origin: SITE } }));
    const { url } = await response.json() as { url: string };
    return { url: new URL(url), cookie: response.headers.get("set-cookie")! };
  };
  const callback = async (query: Record<string, string>, cookie: string) => {
    const response = await handlers.createCallbackHandler(deps)(request(`/callback?${new URLSearchParams(query)}`, { headers: { cookie: cookie.split(";")[0] } }));
    return { result: new URL(response.headers.get("location")!).searchParams.get("google"), response };
  };
  const events = (from = "2026-12-31T15:00:00.000Z", to = "2027-01-31T15:00:00.000Z") =>
    handlers.createEventsHandler(deps)(request(`/events?${new URLSearchParams({ from, to })}`));
  return { handlers, deps, rows, state, calls, request, connect, callback, events, stored: (token = "refresh-1") => seal(token, config.key, "google-refresh-token:user-1") };
}

const granted = (scope: string = GOOGLE_SCOPES.join(" ")) => (url: URL) =>
  url.pathname === "/token" ? Response.json({ access_token: "access", refresh_token: "refresh-1", scope }) : Response.json({});

test("암호화한 값은 같은 용도와 사용자로만 열린다", () => {
  const sealed = seal("비밀", config.key, "a");
  assert.ok(!sealed.includes("비밀"));
  assert.notEqual(sealed, seal("비밀", config.key, "a"));
  assert.equal(open(sealed, config.key, "a"), "비밀");
  assert.equal(open(sealed, config.key, "b"), null);
  assert.equal(open(sealed, Buffer.alloc(32), "a"), null);
  assert.equal(open(sealed.slice(0, -2), config.key, "a"), null);
  assert.equal(open("", config.key, "a"), null);
});

test("키가 빠졌거나 모양이 틀리면 연동을 열지 않는다", (t) => {
  t.mock.method(console, "error", () => {});
  assert.equal(googleConfigFromEnv({}), null);
  assert.equal(googleConfigFromEnv({ GOOGLE_CALENDAR_CLIENT_ID: "a", GOOGLE_CALENDAR_CLIENT_SECRET: "b", GOOGLE_CALENDAR_TOKEN_KEY: "짧음" }), null);
});

test("연결하면 읽기 권한만 요청하고 갱신 토큰을 암호화해 저장한다", async (t) => {
  let exchanged = new URLSearchParams();
  const env = await setup(t, (url, body) => { if (url.pathname === "/token") exchanged = body; return granted()(url); });
  const { url, cookie } = await env.connect();
  assert.equal(url.origin + url.pathname, "https://accounts.google.com/o/oauth2/v2/auth");
  assert.deepEqual(url.searchParams.get("scope")!.split(" ").map((scope) => scope.endsWith(".readonly")), [true, true]);
  assert.equal(url.searchParams.get("redirect_uri"), `${SITE}/api/google-calendar/callback`);
  for (const flag of ["HttpOnly", "Secure", "Path=/api/google-calendar"]) assert.ok(cookie.includes(flag));
  assert.match(cookie, /SameSite=lax/i);
  assert.ok(!cookie.includes(url.searchParams.get("state")!));

  const { result, response } = await env.callback({ state: url.searchParams.get("state")!, code: "code" }, cookie);
  assert.equal(result, "connected");
  assert.match(response.headers.get("set-cookie")!, /Max-Age=0/);
  assert.ok(exchanged.get("code_verifier"));
  const row = env.rows.get("user-1")!;
  assert.ok(!row.refreshToken.includes("refresh-1"));
  assert.equal(open(row.refreshToken, config.key, "google-refresh-token:user-1"), "refresh-1");
});

test("state 나 계정이 다르면 구글에 묻지 않고 연결하지 않는다", async (t) => {
  const env = await setup(t, granted());
  const { url, cookie } = await env.connect();
  const state = url.searchParams.get("state")!;
  assert.equal((await env.callback({ state: "다른 값", code: "code" }, cookie)).result, "failed");
  assert.equal((await env.callback({ state, code: "code" }, "")).result, "failed");
  assert.equal((await env.callback({ state, code: "code" }, "dayflow-google-calendar=v1.a.b.c")).result, "failed");
  env.state.userId = "user-2";
  assert.equal((await env.callback({ state, code: "code" }, cookie)).result, "failed");
  env.state.userId = "user-1";
  assert.equal((await env.callback({ state, error: "access_denied" }, cookie)).result, "denied");
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() + 11 * 60_000 });
  assert.equal((await env.callback({ state, code: "code" }, cookie)).result, "failed");
  assert.deepEqual(env.calls, []);
  assert.equal(env.rows.size, 0);
});

test("권한을 일부만 허용했거나 저장하지 못하면 받은 권한을 돌려준다", async (t) => {
  const partial = await setup(t, granted(GOOGLE_SCOPES[0]));
  let { url, cookie } = await partial.connect();
  assert.equal((await partial.callback({ state: url.searchParams.get("state")!, code: "code" }, cookie)).result, "scope");
  assert.equal(partial.calls.at(-1), "POST https://oauth2.googleapis.com/revoke");
  assert.equal(partial.rows.size, 0);
  t.mock.restoreAll();

  const broken = await setup(t, granted());
  broken.state.saveFails = true;
  ({ url, cookie } = await broken.connect());
  assert.equal((await broken.callback({ state: url.searchParams.get("state")!, code: "code" }, cookie)).result, "failed");
  assert.equal(broken.calls.at(-1), "POST https://oauth2.googleapis.com/revoke");
});

test("표시를 켠 캘린더만 끝까지 읽고 토큰은 돌려주지 않는다", async (t) => {
  const env = await setup(t, (url, _body, token) => {
    if (url.pathname === "/token") return Response.json({ access_token: "access" });
    assert.equal(token, "Bearer access");
    if (url.pathname.endsWith("/calendarList")) {
      return Response.json({ items: [{ id: "me@example.invalid", selected: true }, { id: "숨김" }, { id: "gone", selected: true }] });
    }
    if (url.pathname.includes("gone")) return Response.json({}, { status: 404 });
    assert.ok(url.pathname.includes("me%40example.invalid"));
    assert.equal(url.searchParams.get("singleEvents"), "true");
    const second = url.searchParams.get("pageToken") === "2";
    return Response.json({
      items: [{ id: second ? "b" : "a", summary: second ? "둘째" : "첫째", start: { date: "2027-01-01" }, end: { date: "2027-01-02" } }],
      ...(!second && { nextPageToken: "2" }),
    });
  });
  env.rows.set("user-1", { refreshToken: env.stored(), broken: false });
  const response = await env.events();
  assert.equal(response.headers.get("cache-control"), "no-store");
  const text = await response.text();
  assert.deepEqual((JSON.parse(text) as { events: { title: string }[] }).events.map(({ title }) => title), ["첫째", "둘째"]);
  assert.ok(!/refresh-1|access/.test(text));
});

test("구글이 권한을 거절하면 다시 연결하라고 하고 더 묻지 않는다", async (t) => {
  const env = await setup(t, () => Response.json({ error: "invalid_grant" }, { status: 400 }));
  env.rows.set("user-1", { refreshToken: env.stored(), broken: false });
  assert.deepEqual(await (await env.events()).json(), { connection: "reconnect", events: [] });
  assert.equal(env.rows.get("user-1")!.broken, true);
  await env.events();
  assert.equal(env.calls.length, 1);
  assert.deepEqual(await (await env.handlers.createStatusHandler(env.deps)(env.request(""))).json(), { connection: "reconnect" });
});

test("암호화 키를 바꾸면 다시 연결하게 한다", async (t) => {
  const env = await setup(t);
  env.rows.set("user-1", { refreshToken: seal("refresh-1", Buffer.alloc(32), "google-refresh-token:user-1"), broken: false });
  assert.deepEqual(await (await env.events()).json(), { connection: "reconnect", events: [] });
  assert.deepEqual(env.calls, []);
});

test("구글 장애는 연결을 끊지 않고 502 로 답한다", async (t) => {
  const env = await setup(t, (url) => url.pathname === "/token" ? Response.json({ access_token: "access" }) : Response.json({}, { status: 503 }));
  env.rows.set("user-1", { refreshToken: env.stored(), broken: false });
  assert.equal((await env.events()).status, 502);
  assert.equal(env.rows.get("user-1")!.broken, false);
});

test("기간이 없거나 너무 길면 거절하고, 연결하지 않았으면 구글에 묻지 않는다", async (t) => {
  const env = await setup(t);
  for (const [from, to] of [["", ""], ["2027-01-01", "2027-01-02"], ["2027-01-02T00:00:00Z", "2027-01-01T00:00:00Z"], ["2027-01-01T00:00:00Z", "2027-03-01T00:00:00Z"]]) {
    assert.equal((await env.events(from, to)).status, 400);
  }
  assert.deepEqual(await (await env.events()).json(), { connection: "off", events: [] });
  env.state.userId = null;
  assert.equal((await env.events()).status, 401);
  env.state.open = false;
  assert.equal((await env.events()).status, 501);
  assert.deepEqual(env.calls, []);
});

test("끊으면 먼저 지우고 구글 권한을 취소한다. 취소하지 못하면 알린다", async (t) => {
  let status = 200;
  const env = await setup(t, (_url, body) => { assert.equal(body.get("token"), "refresh-1"); return Response.json({}, { status }); });
  const disconnect = (headers: Record<string, string> = {}) =>
    env.handlers.createDisconnectHandler(env.deps)(env.request("", { method: "DELETE", headers }));
  for (const [reply, revoked] of [[200, true], [400, true], [500, false]] as const) {
    status = reply;
    env.rows.set("user-1", { refreshToken: env.stored(), broken: false });
    assert.deepEqual(await (await disconnect()).json(), { revoked });
    assert.equal(env.rows.size, 0);
  }
  env.rows.set("user-1", { refreshToken: env.stored(), broken: false });
  assert.equal((await disconnect({ origin: "https://evil.invalid" })).status, 403);
  assert.equal(env.rows.size, 1);
});

test("취소·거절·근무 위치는 빼고, 구글 주소만 연다", () => {
  const base = { id: "1", start: { dateTime: "2027-01-01T10:00:00+09:00" }, end: { dateTime: "2027-01-01T11:00:00+09:00" } };
  assert.equal(readEvent("c", { ...base, status: "cancelled" }), null);
  assert.equal(readEvent("c", { ...base, eventType: "workingLocation" }), null);
  assert.equal(readEvent("c", { ...base, attendees: [{ self: true, responseStatus: "declined" }] }), null);
  assert.equal(readEvent("c", { ...base, attendees: [{ responseStatus: "declined" }] })?.title, "제목 없음");
  assert.equal(readEvent("c", { ...base, htmlLink: "https://www.google.com/calendar/event?eid=1" })?.url, "https://www.google.com/calendar/event?eid=1");
  assert.equal(readEvent("c", { ...base, htmlLink: "javascript:alert(1)" })?.url, "https://calendar.google.com/");
});
