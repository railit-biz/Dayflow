import assert from "node:assert/strict";
import test from "node:test";
import { toAuthMethods } from "@/lib/auth/hasPassword";
import {
  hasRecentPasswordLogin,
  needsPasswordCheck,
  REAUTH_WINDOW_SECONDS,
} from "../supabase/functions/delete-account/recent-auth";

const NOW = 1_800_000_000;
const token = (payload: object) =>
  ["header", Buffer.from(JSON.stringify(payload)).toString("base64url"), "signature"].join(".");

test("계정 삭제는 방금 비밀번호로 로그인한 토큰만 통과시킨다", () => {
  const signedIn = (seconds: number, method = "password") =>
    token({ sub: "한글이 든 토큰", amr: [{ method, timestamp: NOW - seconds }] });
  assert.equal(hasRecentPasswordLogin(signedIn(3), NOW), true);
  assert.equal(hasRecentPasswordLogin(signedIn(REAUTH_WINDOW_SECONDS), NOW), true);
  assert.equal(hasRecentPasswordLogin(signedIn(-5), NOW), true, "서버끼리 시계가 조금 어긋나도 통과한다");
  assert.equal(hasRecentPasswordLogin(signedIn(REAUTH_WINDOW_SECONDS + 1), NOW), false);
  assert.equal(hasRecentPasswordLogin(signedIn(3, "token_refresh"), NOW), false);
  assert.equal(hasRecentPasswordLogin(signedIn(3, "recovery"), NOW), false);
});

test("인증 시각을 읽을 수 없는 토큰은 통과시키지 않는다", () => {
  for (const value of ["", "a.b", "a.%%.c", token({}), token({ amr: "password" }), token({ amr: ["password", null] }),
    token({ amr: [{ method: "password", timestamp: "방금" }] })]) {
    assert.equal(hasRecentPasswordLogin(value, NOW), false, value);
  }
});

test("비밀번호를 요구하는 대상이 화면과 같아 Google 전용 계정은 막히지 않는다", () => {
  assert.equal(needsPasswordCheck([{ provider: "google" }]), false);
  for (const providers of [["email"], ["google"], ["email", "google"], ["google", "email"]]) {
    const identities = providers.map((provider) => ({ provider }));
    assert.equal(needsPasswordCheck(identities), toAuthMethods(identities).hasPassword, providers.join());
  }
  // 화면도 인증 수단을 확인하지 못하면 비밀번호를 요구한다(fetchAuthMethods).
  for (const identities of [undefined, null, [], [{ provider: null }]]) assert.equal(needsPasswordCheck(identities), true);
});
