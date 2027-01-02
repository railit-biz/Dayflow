import { randomUUID } from "node:crypto";
import { expect, test as base, type Page } from "playwright/test";
import type { Row } from "./database";
import { BACKEND_URL } from "./env";
import type { Charge } from "./portone";
import { routeGoogleConsent } from "./google";
import { routePortoneWindow } from "./portone-window";

interface BillingState {
  plan: string;
  subscription: Row | null;
  cards: Array<{ billingKey: string; deleted: boolean }>;
  charges: Charge[];
}

async function control<T>(method: string, path: string, body?: object): Promise<T> {
  const response = await fetch(`${BACKEND_URL}/__test${path}`, { method, body: body && JSON.stringify(body) });
  if (!response.ok) throw new Error(`가짜 서버 준비 실패: ${method} ${path} ${response.status}`);
  return await response.json() as T;
}

/** 테스트마다 새로 만드는 무료 계정과, 서버에 저장된 그 계정의 상태. */
export class Account {
  private constructor(readonly id: string, readonly email: string, readonly password: string) {}

  static async create() {
    const email = `e2e-${randomUUID()}@example.invalid`;
    const password = "e2e-password";
    const { id } = await control<{ id: string }>("POST", "/users", { email, password });
    return new Account(id, email, password);
  }

  rows = (table: "profiles" | "transactions" | "calendar_events" | "notes" | "subscriptions") =>
    control<Row[]>("GET", `/users/${this.id}/${table}`);
  billing = () => control<BillingState>("GET", `/users/${this.id}/billing`);
  /** 결제 과정 없이 Pro 로 만든다. Pro 화면만 볼 때 쓴다. */
  makePro = () => control<null>("POST", `/users/${this.id}/pro`);
  /** 편집기를 거치지 않고 메모 본문을 바꾼다. */
  setNoteBody = (body: string) => control<null>("POST", `/users/${this.id}/noteBody`, { body });
  /** 가짜 구글의 상태. revoked 면 그동안 받은 권한을 모두 지운다. */
  google = (state: "up" | "down" | "revoked") => control<null>("POST", `/google/${state}`);
  /** 다음 결제일이 지난 것으로 만든다. */
  makeDue = () => control<null>("POST", `/users/${this.id}/due`);
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);
const takeUnexpected = () => control<string[]>("DELETE", "/unexpected");

export const test = base.extend<{ account: Account; isolated: void }>({
  // Playwright 는 첫 인자로 구조 분해만 받는다.
  // eslint-disable-next-line no-empty-pattern
  account: async ({}, provide) => {
    await provide(await Account.create());
  },

  /** 바깥 주소를 막고, 흉내 내지 않은 요청이 있었으면 테스트를 실패시킨다. */
  isolated: [async ({ context }, provide) => {
    await takeUnexpected();
    const external: string[] = [];
    await context.route((url) => !LOCAL_HOSTS.has(url.hostname), async (route) => {
      const url = new URL(route.request().url());
      external.push(`브라우저의 바깥 요청 ${url.origin}${url.pathname}`);
      await route.abort();
    });
    // 나중에 건 규칙이 먼저 적용된다.
    await routePortoneWindow(context);
    await routeGoogleConsent(context);
    await provide();
    expect([...external, ...await takeUnexpected()], "가짜 서버가 모르는 요청").toEqual([]);
  }, { auto: true }],
});

/** 로그인하지 않은 채 화면을 열고, 로그인 화면을 거쳐 그 화면으로 돌아온다. */
export async function signIn(page: Page, account: Account, path: string) {
  await page.goto(path);
  await expect(page).toHaveURL((url) => url.pathname === "/login" && url.searchParams.get("next") === path);
  await page.getByLabel("이메일", { exact: true }).fill(account.email);
  await page.getByLabel("비밀번호", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: /^로그인/ }).click();
  await expect(page).toHaveURL((url) => url.pathname + url.search === path);
}

export { expect };
