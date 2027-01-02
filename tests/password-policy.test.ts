import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { before, test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { AuthView } from "@/data/auth";
import { authErrorMessage } from "@/lib/auth/errors";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/flow";
import { AUTH_TEXT } from "@/screens/auth/authText";
import { pwdScore } from "@/screens/auth/pwdScore";

const short = "a".repeat(MIN_PASSWORD_LENGTH - 1);
const enough = "a".repeat(MIN_PASSWORD_LENGTH);
const limit = new RegExp(`${MIN_PASSWORD_LENGTH}자`);

let useAuth: typeof import("@/data/auth").useAuth;
let canSubmitLogin: typeof import("@/screens/auth/useAuthForms").canSubmitLogin;
let actions: typeof import("../app/(auth)/_actions");
let resetRecoveredPassword: typeof import("@/lib/auth/recovery-actions").resetRecoveredPassword;

before(async () => {
  // 화면 훅과 서버 액션을 한 프로세스에서 불러온다. server-only 는 Next 번들러 밖에서 항상 던져서 비워 둔다.
  const { cache, resolve } = createRequire(import.meta.url);
  const id = resolve("server-only");
  cache[id] = { id, filename: id, loaded: true, exports: {} } as NodeJS.Module;
  ({ useAuth } = await import("@/data/auth"));
  ({ canSubmitLogin } = await import("@/screens/auth/useAuthForms"));
  actions = await import("../app/(auth)/_actions");
  ({ resetRecoveredPassword } = await import("@/lib/auth/recovery-actions"));
});

function form(password: string) {
  const data = new FormData();
  data.set("email", "user@example.invalid");
  data.set("password", password);
  return data;
}

// 길이 검사를 통과하면 요청 밖에서 쿠키를 읽다가 멈춘다. Supabase 로는 나가지 않는다.
const pastValidation = /outside a request scope/;

function auth(): AuthView {
  let view!: AuthView;
  function Probe() {
    view = useAuth();
    return null;
  }
  renderToStaticMarkup(createElement(Probe));
  return view;
}

test("가입과 변경은 최소 길이보다 짧은 비밀번호를 거절한다", async () => {
  assert.equal(MIN_PASSWORD_LENGTH, 8);
  const { signUp, updatePassword } = auth();
  for (const result of [await updatePassword(short, "current"), await signUp("new@example.invalid", short)]) {
    assert.equal(result.ok, false);
    assert.match(result.message ?? "", limit);
  }
  assert.equal((await signUp("new@example.invalid", enough)).ok, true);
  // 길이는 통과하고, 로그인하지 않은 상태라서 멈춘다.
  assert.doesNotMatch((await updatePassword(enough, "current")).message ?? "", limit);
});

test("예전에 만든 6자 비밀번호로도 로그인하고 재인증할 수 있다", async () => {
  assert.equal(canSubmitLogin("old@example.invalid", "123456"), true);
  assert.equal(canSubmitLogin("old@example.invalid", ""), false);
  const { signIn, reauthenticate } = auth();
  assert.equal((await signIn("old@example.invalid", "123456")).ok, true);
  assert.equal((await reauthenticate("123456")).message, "로그인 정보를 찾을 수 없어요.");
});

test("안내 문구와 강도 표시가 최소 길이와 같다", () => {
  const { ko, en } = AUTH_TEXT;
  for (const text of [ko.pwdPlaceholder, ko.pwdTooShort, ko.fpResetSub, authErrorMessage({ message: "Password should be at least 6 characters" })]) {
    assert.match(text, limit);
  }
  for (const text of [en.pwdPlaceholder, en.pwdTooShort, en.fpResetSub]) {
    assert.match(text, new RegExp(`\\b${MIN_PASSWORD_LENGTH}\\b`));
  }
  assert.deepEqual([pwdScore(short), pwdScore(enough)], [0, 1]);
});

test("서버 액션은 화면을 거치지 않은 짧은 비밀번호도 거절한다", async () => {
  for (const result of [await actions.signUpAction(null, form(short)), await resetRecoveredPassword(short)]) {
    assert.equal(result.ok, false);
    assert.match(result.message ?? "", limit);
  }
  await assert.rejects(actions.signUpAction(null, form(enough)), pastValidation);
});

test("서버 로그인은 예전에 만든 6자 비밀번호를 막지 않는다", async () => {
  await assert.rejects(actions.signInAction(null, form("123456")), pastValidation);
});
