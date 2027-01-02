// 가짜 Supabase(auth·rest)와 포트원을 한 주소에서 답하는 처리기. 앱 서버와 브라우저가 같은 상태를 본다.
// 상태는 사용자별로 나뉘므로 테스트마다 새 사용자를 만들면 서로 섞이지 않는다.
import { randomUUID } from "node:crypto";
import { Database, stamp, type Caller, type Json, type Row } from "./database";
import { KEYS } from "./env";
import { ApiError, Unsupported } from "./errors";
import { FakeGoogle } from "./google";
import { FakePortone } from "./portone";

interface User {
  id: string;
  email: string;
  password: string;
  createdAt: string;
}

/** 실제 서버도 정상 흐름에서 돌려주는 오류. 그 밖의 표 오류는 앱이나 가짜 서버가 잘못된 것이다. */
const EXPECTED_DB_ERRORS = new Set(["23505", "PGRST116"]);
const SESSION_SECONDS = 3600;

export class FakeBackend {
  private readonly db = new Database();
  private readonly portone = new FakePortone();
  private readonly google = new FakeGoogle();
  private readonly users = new Map<string, User>();
  /** 토큰 → 사용자 id. */
  private readonly accessTokens = new Map<string, string>();
  private readonly refreshTokens = new Map<string, string>();
  /** 흉내 내지 않는 요청. 테스트가 끝날 때 비어 있는지 확인한다. */
  private unexpected: string[] = [];

  async handle(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const cors = {
      "Access-Control-Allow-Origin": request.headers.get("origin") ?? "*",
      "Access-Control-Allow-Methods": "GET, HEAD, POST, PATCH, DELETE",
      "Access-Control-Allow-Headers": request.headers.get("access-control-request-headers") ?? "*",
      "Access-Control-Expose-Headers": "Content-Range",
    };
    const reply = (status: number, body?: unknown, headers: Record<string, string> = {}) =>
      body === undefined || status === 204
        ? new Response(null, { status, headers: { ...cors, ...headers } })
        : Response.json(body, { status, headers: { ...cors, ...headers } });
    if (request.method === "OPTIONS") return reply(204);

    const where = `${request.method} ${url.pathname}${url.search}`;
    try {
      const text = await request.text();
      if (url.pathname.startsWith("/google/")) {
        return reply(200, this.google.handle(request.method, url, request.headers, new URLSearchParams(text)));
      }
      const body: unknown = text ? JSON.parse(text) : null;
      if (url.pathname.startsWith("/__test/")) return reply(200, this.control(request.method, url, body) ?? null);
      if (url.pathname.startsWith("/auth/v1/")) return reply(...this.auth(request, url, asObject(body)));
      if (url.pathname.startsWith("/portone/")) {
        return reply(200, this.portone.handle(request.method, url, request.headers, asObject(body)));
      }
      if (url.pathname.startsWith("/rest/v1/")) {
        const result = this.rest(request, url, body);
        return reply(result.status, result.body, result.contentRange ? { "Content-Range": result.contentRange } : {});
      }
      throw new Unsupported("주소");
    } catch (error) {
      if (error instanceof ApiError) {
        if (url.pathname.startsWith("/rest/") && error.status !== 401 && !EXPECTED_DB_ERRORS.has(error.code)) {
          this.unexpected.push(`${where} → ${error.code} ${error.message}`);
        }
        const { code, message } = error;
        if (url.pathname.startsWith("/google/")) return reply(error.status, { error: code });
        if (url.pathname.startsWith("/portone/")) return reply(error.status, { type: code, message });
        return reply(error.status, { code, error_code: code, message, msg: message, details: null, hint: null });
      }
      const message = error instanceof Error ? error.message : String(error);
      this.unexpected.push(`${where} → ${message}`);
      return reply(501, { code: "E2E_UNSUPPORTED", message });
    }
  }

  private rest(request: Request, url: URL, body: unknown) {
    const path = url.pathname.slice("/rest/v1/".length);
    if (path === "rpc/get_shared_note") {
      return { status: 200, body: this.db.sharedNote(asObject(body).p_token) as Json, contentRange: undefined };
    }
    const caller = this.caller(request);
    if (path.startsWith("rpc/")) {
      // 반복 거래가 없는 사용자만 다루므로 새로 만들 거래도 없다.
      if (path === "rpc/post_due_ledger_rules") return { status: 200, body: [] as Json, contentRange: undefined };
      throw new Unsupported("함수");
    }
    return this.db.handle({
      method: request.method,
      table: path,
      params: url.searchParams,
      prefer: request.headers.get("prefer") ?? "",
      single: request.headers.get("accept")?.includes("vnd.pgrst.object") ?? false,
      body,
    }, caller);
  }

  private bearer(request: Request) {
    return request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  }

  private caller(request: Request): Caller {
    if (request.headers.get("apikey") === KEYS.serviceRole) return { role: "service" };
    const userId = this.accessTokens.get(this.bearer(request));
    if (!userId) throw new ApiError(401, "PGRST301", "JWT is missing or revoked");
    return { role: "user", userId };
  }

  private auth(request: Request, url: URL, body: Record<string, unknown>): [number, unknown?] {
    const route = `${request.method} ${url.pathname.slice("/auth/v1".length)}`;
    if (route === "POST /token") {
      const grant = url.searchParams.get("grant_type");
      if (grant === "password") {
        const user = [...this.users.values()].find((entry) => entry.email === body.email);
        if (user?.password !== body.password || !user) {
          throw new ApiError(400, "invalid_credentials", "Invalid login credentials");
        }
        return [200, this.openSession(user)];
      }
      if (grant === "refresh_token") {
        const token = String(body.refresh_token);
        const user = this.users.get(this.refreshTokens.get(token) ?? "");
        if (!user) throw new ApiError(400, "refresh_token_not_found", "Invalid Refresh Token");
        this.refreshTokens.delete(token);
        return [200, this.openSession(user)];
      }
      throw new Unsupported("로그인 방식");
    }

    const lookup = /^GET \/admin\/users\/([\w-]+)$/.exec(route);
    if (lookup) {
      if (request.headers.get("apikey") !== KEYS.serviceRole) throw new ApiError(403, "not_admin", "User not allowed");
      const user = this.users.get(lookup[1]);
      if (!user) throw new ApiError(404, "user_not_found", "User not found");
      return [200, publicUser(user)];
    }

    // 메일 링크의 token_hash. 테스트는 계정 id 를 그대로 쓴다.
    if (route === "POST /verify") {
      const user = this.users.get(String(body.token_hash));
      if (!user) throw new ApiError(403, "otp_expired", "Email link is invalid or has expired");
      return [200, this.openSession(user)];
    }
    if (route !== "GET /user" && route !== "POST /logout") throw new Unsupported("인증 요청");
    const user = this.users.get(this.accessTokens.get(this.bearer(request)) ?? "");
    if (!user) throw new ApiError(403, "session_not_found", "Session from session_id claim in JWT does not exist");
    if (route === "GET /user") return [200, publicUser(user)];
    for (const tokens of [this.accessTokens, this.refreshTokens]) {
      for (const [token, owner] of tokens) if (owner === user.id) tokens.delete(token);
    }
    return [204];
  }

  private openSession(user: User) {
    const expiresAt = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
    const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
    const accessToken = [
      part({ alg: "HS256", typ: "JWT" }),
      part({ sub: user.id, email: user.email, role: "authenticated", aud: "authenticated", exp: expiresAt, session_id: randomUUID() }),
      "e2e",
    ].join(".");
    const refreshToken = randomUUID();
    this.accessTokens.set(accessToken, user.id);
    this.refreshTokens.set(refreshToken, user.id);
    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      token_type: "bearer",
      expires_in: SESSION_SECONDS,
      expires_at: expiresAt,
      user: publicUser(user),
    };
  }

  /** 테스트만 부르는 준비·확인용 주소. */
  private control(method: string, url: URL, body: unknown): unknown {
    const route = `${method} ${url.pathname.slice("/__test".length)}`;
    if (route === "GET /health") return "ok";
    if (route === "POST /unexpected") {
      if (body) this.unexpected.push(String(asObject(body).message));
      return null;
    }
    if (route === "DELETE /unexpected") {
      const seen = this.unexpected;
      this.unexpected = [];
      return seen;
    }
    if (route === "POST /users") {
      const { email, password } = asObject(body);
      const user = { id: randomUUID(), email: String(email), password: String(password), createdAt: stamp() };
      this.users.set(user.id, user);
      // 가입 트리거(handle_new_user)처럼 프로필과 분류를 만든다. 분류는 이미 있는 경우를 확인할 만큼만 둔다.
      this.db.insert("profiles", { id: user.id });
      for (const kind of ["expense", "subscription"]) this.db.insert("categories", { user_id: user.id, name: "기타", kind });
      return { id: user.id };
    }

    const google = /^POST \/google\/(up|down|revoked)$/.exec(route);
    if (google) {
      this.google.down = google[1] === "down";
      if (google[1] === "revoked") this.google.revokeAll();
      return null;
    }
    if (route === "POST /portone/billing-keys") return this.portone.issue(String(asObject(body).customerKey));

    const match = /^(GET|POST) \/users\/([\w-]+)\/(\w+)$/.exec(route);
    if (!match || !this.users.has(match[2])) throw new Unsupported("테스트 주소");
    const [, verb, userId, target] = match;
    const mine = (table: string) => this.db.rows(table).filter((row) => (row.user_id ?? row.id) === userId);
    if (verb === "GET" && target === "billing") {
      const subscription: Row | null = mine("billing_subscriptions")[0] ?? null;
      const customerKey = subscription?.customer_key;
      return {
        plan: mine("profiles")[0].plan,
        subscription,
        cards: this.portone.cards.filter((card) => card.customerKey === customerKey),
        charges: this.portone.charges.filter((charge) => charge.customerKey === customerKey),
      };
    }
    if (verb === "POST" && target === "due") {
      // 결제일이 방금 지난 것으로 만든다. 청구 자체는 앱의 청구 작업이 한다.
      const past = stamp(new Date(Date.now() - 60_000));
      for (const row of mine("billing_subscriptions")) Object.assign(row, { current_period_end: past, next_charge_at: past });
      return null;
    }
    if (verb === "POST" && target === "pro") {
      Object.assign(mine("profiles")[0], { plan: "pro" });
      return null;
    }
    if (verb === "POST" && target === "noteBody") {
      // 편집기를 거치지 않고 API 로 직접 저장한 본문.
      for (const row of mine("notes")) row.body = String(asObject(body).body);
      return null;
    }
    if (verb === "GET") return mine(target);
    throw new Unsupported("테스트 주소");
  }
}

function publicUser(user: User) {
  return {
    id: user.id,
    aud: "authenticated",
    role: "authenticated",
    email: user.email,
    email_confirmed_at: user.createdAt,
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: {},
    identities: [],
    created_at: user.createdAt,
    updated_at: user.createdAt,
  };
}

function asObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? { ...value } : {};
}
