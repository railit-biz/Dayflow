import assert from "node:assert/strict";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { AUTH_DARK_SCRIPT } from "@/lib/auth/dark-script";
import { createPreferencesStore } from "@/store/preferences";

const KEY = "dayflow.preferences";

function bodyClasses(pathname: string, stored: string | null | Error): string[] {
  const classes: string[] = [];
  runInNewContext(AUTH_DARK_SCRIPT, {
    location: { pathname },
    localStorage: {
      getItem: (key: string) => {
        if (stored instanceof Error) throw stored;
        return key === KEY ? stored : null;
      },
    },
    document: { body: { classList: { add: (name: string) => classes.push(name) } } },
  });
  return classes;
}

/** 저장소가 실제로 남기는 값. 저장 모양이 바뀌면 아래 테스트가 실패한다. */
function savedGuest(dark: boolean): string {
  const entries = new Map<string, string>();
  const store = createPreferencesStore(() => ({
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => void entries.set(key, value),
    removeItem: (key) => void entries.delete(key),
  }));
  store.getState().setTweak("dark", dark);
  return entries.get(KEY) ?? assert.fail("저장된 값이 없다");
}

test("다크 모드를 켠 사용자는 인증 화면의 뼈대부터 어둡게 본다", () => {
  for (const path of ["/login", "/signup", "/forgot", "/reset-password"]) {
    assert.deepEqual(bodyClasses(path, savedGuest(true)), ["dark"], path);
    assert.deepEqual(bodyClasses(path, savedGuest(false)), [], path);
  }
  // 계정별로 나누기 전의 저장값도 게스트 설정으로 읽는다.
  assert.deepEqual(bodyClasses("/login", JSON.stringify({ state: { tweaks: { dark: true } } })), ["dark"]);
});

test("다른 화면이거나 저장값을 읽지 못하면 그대로 둔다", () => {
  assert.deepEqual(bodyClasses("/", savedGuest(true)), []);
  assert.deepEqual(bodyClasses("/tools/crop", savedGuest(true)), []);
  assert.deepEqual(bodyClasses("/login", null), []);
  assert.deepEqual(bodyClasses("/login", "{"), []);
  assert.deepEqual(bodyClasses("/login", new Error("저장소 차단")), []);
  // 로그아웃 상태에서는 다른 계정의 설정을 쓰지 않는다.
  const account = { state: { guest: {}, accounts: { a: { values: { dark: true }, dirty: [] } } } };
  assert.deepEqual(bodyClasses("/login", JSON.stringify(account)), []);
});
