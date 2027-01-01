import "server-only";
// /api/google-calendar/* 의 본체. 사용자·저장소·설정은 밖에서 받아 테스트가 바꿔 넣는다.
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { rejectCrossOrigin } from "@/lib/same-origin";
import { getAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { exchangeCode, GoogleRevoked, googleAuthUrl, listEvents, revokeToken } from "./api";
import { googleConfigFromEnv, type GoogleConfig } from "./config";
import { open, seal } from "./seal";
import { GOOGLE_RETURN_PATH, MAX_RANGE_DAYS, type GoogleConnection, type GoogleEventsReply, type GoogleReturn } from "./types";

const COOKIE = "dayflow-google-calendar";
const COOKIE_PATH = "/api/google-calendar";
const COOKIE_SECONDS = 10 * 60;
const CALLBACK_PATH = "/api/google-calendar/callback";

export interface ConnectionRow { refreshToken: string; broken: boolean }

/** 연결 정보. refreshToken 은 암호화된 값이다. */
export interface ConnectionStore {
  get(userId: string): Promise<ConnectionRow | null>;
  save(userId: string, refreshToken: string): Promise<void>;
  /** 그사이 다시 연결했으면 바꾸지 않는다. */
  markBroken(userId: string, refreshToken: string): Promise<void>;
  /** 지운 행을 돌려준다. */
  remove(userId: string): Promise<ConnectionRow | null>;
}

export interface GoogleDeps {
  /** 키가 없어 연동을 열지 않은 환경이면 null. */
  open: () => { config: GoogleConfig; store: ConnectionStore } | null;
  /** 로그인하지 않았으면 null. */
  loadUserId: () => Promise<string | null>;
}

export const googleDeps: GoogleDeps = {
  open() {
    const config = googleConfigFromEnv();
    const db = getAdminClient();
    if (!config || !db || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return null;
    const table = () => db.from("google_calendar_connections");
    const row = (data: { refresh_token: string; broken: boolean } | null) =>
      data && { refreshToken: data.refresh_token, broken: data.broken };
    return {
      config,
      store: {
        async get(userId) {
          const { data, error } = await table().select("refresh_token,broken").eq("user_id", userId).maybeSingle();
          if (error) throw new Error(`google store ${error.code}`);
          return row(data);
        },
        async save(userId, refreshToken) {
          const { error } = await table().upsert({
            user_id: userId, refresh_token: refreshToken, broken: false, connected_at: new Date().toISOString(),
          });
          if (error) throw new Error(`google store ${error.code}`);
        },
        async markBroken(userId, refreshToken) {
          const { error } = await table().update({ broken: true }).eq("user_id", userId).eq("refresh_token", refreshToken);
          if (error) throw new Error(`google store ${error.code}`);
        },
        async remove(userId) {
          const { data, error } = await table().delete().eq("user_id", userId).select("refresh_token,broken");
          if (error) throw new Error(`google store ${error.code}`);
          return row(data[0] ?? null);
        },
      },
    };
  },
  async loadUserId() {
    const { data: { user } } = await (await createClient()).auth.getUser();
    return user?.id ?? null;
  },
};

const tokenContext = (userId: string) => `google-refresh-token:${userId}`;
const COOKIE_CONTEXT = "google-connect";
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const sameText = (a: string, b: string) => {
  const [left, right] = [a, b].map((value) => createHash("sha256").update(value).digest());
  return timingSafeEqual(left, right);
};

function logFailure(what: string, error: unknown) {
  console.error(`[google] ${what}`, error instanceof Error ? error.message : "");
}

type Session = NonNullable<ReturnType<GoogleDeps["open"]>> & { userId: string };

/** 설정과 로그인을 확인하고 실행한다. 저장소나 구글이 답하지 않으면 502. */
function withSession(deps: GoogleDeps, run: (session: Session, req: Request) => Promise<Response>) {
  return async (req: Request): Promise<Response> => {
    const crossOrigin = rejectCrossOrigin(req);
    if (crossOrigin) return crossOrigin;
    const opened = deps.open();
    if (!opened) return json({ error: "not_configured" }, 501);
    try {
      const userId = await deps.loadUserId();
      return userId ? await run({ ...opened, userId }, req) : json({ error: "unauthorized" }, 401);
    } catch (error) {
      logFailure("요청 실패", error);
      return json({ error: "google_unavailable" }, 502);
    }
  };
}

/** GET /api/google-calendar. 연결 상태만 알린다. 구글에는 묻지 않는다. */
export const createStatusHandler = (deps: GoogleDeps) => withSession(deps, async ({ store, userId }) => {
  const row = await store.get(userId);
  const connection: GoogleConnection = !row ? "off" : row.broken ? "reconnect" : "on";
  return json({ connection });
});

/** DELETE /api/google-calendar. 연결 정보를 지우고 구글 권한을 취소한다. */
export const createDisconnectHandler = (deps: GoogleDeps) => withSession(deps, async ({ config, store, userId }) => {
  // 취소가 실패해도 우리는 더 읽지 않도록 먼저 지운다.
  const row = await store.remove(userId);
  const token = row && open(row.refreshToken, config.key, tokenContext(userId));
  // 구글이 이미 거절한 연결은 취소할 것이 없다.
  return json({ revoked: !row || row.broken || (token !== null && await revokeToken(token)) });
});

/** POST /api/google-calendar/connect. 구글 동의 화면 주소를 돌려준다. */
export const createConnectHandler = (deps: GoogleDeps) => withSession(deps, async ({ config, userId }, req) => {
  const { origin, protocol } = new URL(req.url);
  const [state, verifier] = [randomBytes(32), randomBytes(32)].map((bytes) => bytes.toString("base64url"));
  const response = NextResponse.json({
    url: googleAuthUrl(config, {
      redirectUri: origin + CALLBACK_PATH, state, challenge: createHash("sha256").update(verifier).digest("base64url"),
    }),
  }, { headers: { "Cache-Control": "no-store" } });
  const ticket = JSON.stringify({ state, verifier, userId, expiresAt: Date.now() + COOKIE_SECONDS * 1000 });
  // 구글에서 돌아올 때 쿠키가 와야 해서 lax 다.
  response.cookies.set(COOKIE, seal(ticket, config.key, COOKIE_CONTEXT), {
    httpOnly: true, sameSite: "lax", secure: protocol === "https:", path: COOKIE_PATH, maxAge: COOKIE_SECONDS,
  });
  return response;
});

interface Ticket { state: string; verifier: string; userId: string; expiresAt: number }

function readTicket(req: Request, key: Buffer): Ticket | null {
  const cookie = req.headers.get("cookie")?.split(/;\s*/).find((part) => part.startsWith(`${COOKIE}=`));
  const text = cookie && open(decodeURIComponent(cookie.slice(COOKIE.length + 1)), key, COOKIE_CONTEXT);
  const ticket = text ? JSON.parse(text) as Ticket : null;
  return ticket && ticket.expiresAt > Date.now() ? ticket : null;
}

/** GET /api/google-calendar/callback. 구글 동의 화면에서 돌아오는 주소. */
export function createCallbackHandler(deps: GoogleDeps) {
  async function finish(req: Request): Promise<GoogleReturn> {
    const { origin, searchParams } = new URL(req.url);
    const opened = deps.open();
    if (!opened) return "failed";
    const { config, store } = opened;
    const ticket = readTicket(req, config.key);
    if (!ticket || !sameText(searchParams.get("state") ?? "", ticket.state)) return "failed";
    // 연결을 시작한 계정과 지금 로그인한 계정이 같아야 한다.
    if (await deps.loadUserId() !== ticket.userId) return "failed";
    if (searchParams.get("error") === "access_denied") return "denied";
    const code = searchParams.get("code");
    if (!code) return "failed";

    const { refreshToken, allScopes } = await exchangeCode(config, {
      code, verifier: ticket.verifier, redirectUri: origin + CALLBACK_PATH,
    });
    if (!allScopes) {
      await revokeToken(refreshToken);
      return "scope";
    }
    try {
      await store.save(ticket.userId, seal(refreshToken, config.key, tokenContext(ticket.userId)));
    } catch (error) {
      await revokeToken(refreshToken);
      throw error;
    }
    return "connected";
  }

  return async (req: Request): Promise<Response> => {
    const result = await finish(req).catch((error): GoogleReturn => {
      logFailure("연결 실패", error);
      return "failed";
    });
    const response = NextResponse.redirect(new URL(`${GOOGLE_RETURN_PATH}&google=${result}`, new URL(req.url).origin), 303);
    response.cookies.set(COOKIE, "", { path: COOKIE_PATH, maxAge: 0 });
    return response;
  };
}

const ISO_INSTANT = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{3})?Z$/;

/** GET /api/google-calendar/events?from=&to=. 그 기간의 구글 일정. 저장하지 않는다. */
export const createEventsHandler = (deps: GoogleDeps) => withSession(deps, async ({ config, store, userId }, req) => {
  const params = new URL(req.url).searchParams;
  const [from, to] = ["from", "to"].map((name) => params.get(name) ?? "");
  const days = (Date.parse(to) - Date.parse(from)) / 86_400_000;
  if (!ISO_INSTANT.test(from) || !ISO_INSTANT.test(to) || !(days > 0 && days <= MAX_RANGE_DAYS)) {
    return json({ error: "invalid_range" }, 400);
  }
  const reply = (connection: GoogleConnection, events: GoogleEventsReply["events"] = []) =>
    json({ connection, events } satisfies GoogleEventsReply);

  const row = await store.get(userId);
  if (!row) return reply("off");
  if (row.broken) return reply("reconnect");
  const token = open(row.refreshToken, config.key, tokenContext(userId));
  try {
    if (token === null) throw new GoogleRevoked();
    return reply("on", await listEvents(config, token, from, to));
  } catch (error) {
    if (!(error instanceof GoogleRevoked)) throw error;
    await store.markBroken(userId, row.refreshToken);
    return reply("reconnect");
  }
});
