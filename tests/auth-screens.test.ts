import { render } from "./support/render";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement as h } from "react";
import { AuthSkeleton } from "../app/(auth)/AuthSkeleton";
import { AUTH_TEXT } from "@/screens/auth/authText";
import { LoginForm, type LoginFormProps } from "@/screens/auth/LoginForm";
import { MobileAuthFrame, MobileRecoveryFrame } from "@/screens/auth/MobileAuthFrame";
import { PCForgot, PcRecoveryFrame } from "@/screens/auth/PcForgot";
import { PCLogin } from "@/screens/auth/PcLogin";
import { PCSignup } from "@/screens/auth/PcSignup";
import { LoginScreen } from "@/screens/auth/MobileLogin";
import { SignupScreen } from "@/screens/auth/MobileSignup";
import { ForgotScreen } from "@/screens/auth/MobileForgot";
import { RecoveryRequest, type RecoveryRequestProps } from "@/screens/auth/RecoveryRequest";
import { RecoveryReset, type RecoveryResetProps } from "@/screens/auth/RecoveryReset";
import { SignupForm, type SignupFormProps } from "@/screens/auth/SignupForm";
import { invalidSignupFields } from "@/screens/auth/authForm";

const t = AUTH_TEXT.ko;
const noop = () => {};
const idle = async () => {};
const google = { start: idle, pending: false, error: null };
const email = "user@example.invalid";

const login = (form: Partial<LoginFormProps["form"]> = {}, props: Partial<LoginFormProps> = {}) => render(h(LoginForm, {
  t, google, callbackError: null, ...props,
  form: {
    email: "", setEmail: noop, pwd: "", setPwd: noop, remember: false, setRemember: noop, submitting: false,
    submit: idle, error: null, notice: null, unconfirmed: false, resendConfirmation: idle, resending: false, resendRemaining: 0, ...form,
  },
}));

const noErrors = { name: false, email: false, pwd: false, agree: false };
const signup = (form: Partial<SignupFormProps["form"]> = {}, props: Partial<SignupFormProps> = {}) => render(h(SignupForm, {
  t, google, ...props,
  form: {
    name: "", setName: noop, email: "", setEmail: noop, pwd: "", setPwd: noop, agree: false, setAgree: noop, fieldErrors: noErrors,
    submitting: false, submit: async () => null, error: null, notice: null, sentTo: null, resend: idle, resending: false, resendRemaining: 0, ...form,
  },
}));

const request = (req: Partial<RecoveryRequestProps["req"]> = {}, props: Partial<RecoveryRequestProps> = {}) => render(h(RecoveryRequest, {
  t, callbackError: null, ...props,
  req: {
    email: "", setEmail: noop, sending: false, canSend: false, send: idle, error: null, notice: null, sentTo: null, resend: idle,
    resendRemaining: 0, changeEmail: noop, ...req,
  },
}));

const reset = (form: Partial<RecoveryResetProps["form"]> = {}, props: Partial<RecoveryResetProps> = {}) => render(h(RecoveryReset, {
  t, ...props,
  form: {
    phase: "form", email, pwd: "", setPwd: noop, pwd2: "", setPwd2: noop, tooShort: false, mismatch: false, canSubmit: false,
    saving: false, submit: idle, error: null, ...form,
  },
}));

const disabled = (item: { attrs: Readonly<Record<string, string>> }) => item.attrs.disabled !== undefined;

test("로그인은 구글 안내와 입력칸, 이동 버튼을 갖추고 아이디 기억하기는 PC 에만 있다", () => {
  const view = login();
  assert.equal(view.get("heading").name, "다시 만나서 반가워요");
  assert.match(view.text, /구글로 처음 시작하면 만 14세 이상이고 이용약관에 동의한 것으로 봐요/);
  assert.equal(view.all("link", /새 탭에서 열기/).length, 2);
  assert.equal(view.field("비밀번호").attrs.type, "password");
  view.get("button", "비밀번호 보기");
  view.get("button", "비밀번호를 잊으셨나요?");
  view.get("button", "가입하기");
  assert.equal(view.field("비밀번호").attrs.placeholder, "비밀번호 입력");
  // 빈 칸이어도 눌러서 무엇이 빠졌는지 알 수 있어야 한다. 누른 뒤의 안내는 e2e/login.spec.ts 에서 본다.
  assert.ok(!disabled(view.get("button", "로그인")));
  assert.equal(view.all("checkbox").length, 0);
  login({}, { wide: true }).get("checkbox", "아이디 기억하기");
});

test("로그인 오류는 폼, 구글, 메일 링크 순서로 하나만 알린다", () => {
  const callbackError = "link_expired";
  const failed = { ...google, error: "구글 오류" };
  assert.equal(login({ error: "폼 오류" }, { google: failed, callbackError }).get("alert").text, "폼 오류");
  assert.equal(login({}, { google: failed, callbackError }).get("alert").text, "구글 오류");
  assert.equal(login({}, { callbackError }).get("alert").text, t.loginCallbackErrors.link_expired);
  assert.equal(login().all("alert").length, 0);
});

test("인증하지 않은 계정은 인증 메일을 다시 받을 수 있고, 기다리는 동안에는 버튼 밖에 남은 시간을 적는다", () => {
  assert.ok(!disabled(login({ unconfirmed: true }).get("button", "인증 메일 다시 보내기")));
  const waiting = login({ unconfirmed: true, resendRemaining: 42, notice: "다시 보냈어요" });
  assert.ok(disabled(waiting.get("button", "인증 메일 다시 보내기")));
  assert.match(waiting.text, /42초 뒤에 다시 보낼 수 있어요/);
  assert.equal(waiting.get("status").text, "다시 보냈어요");
  const resending = login({ unconfirmed: true, resending: true, email, pwd: "short" });
  for (const name of ["메일 보내는 중…", "로그인"]) assert.ok(disabled(resending.get("button", name)), name);
});

test("로그인하는 동안에는 입력과 버튼을 잠근다", () => {
  const view = login({ submitting: true, email, pwd: "short" });
  for (const item of [view.get("button", "로그인하는 중…"), view.get("button", "구글로 계속하기")]) {
    assert.ok(disabled(item), item.name);
  }
  // disabled 로 잠그면 모바일에서 포커스를 잃어 키보드가 닫힌다.
  for (const field of [view.field("이메일"), view.field("비밀번호")]) {
    assert.ok(!disabled(field) && field.attrs.readonly !== undefined, field.name);
  }
  assert.ok(disabled(login({}, { google: { ...google, pending: true } }).get("button", "구글로 이동하는 중…")));
});

test("가입에서 빠뜨린 칸마다 오류를 잇고 동의 안내를 남긴다", () => {
  const view = signup({ fieldErrors: invalidSignupFields({ name: " ", email: "a@", pwd: "1234567", agree: false }) });
  assert.equal(view.description(view.field("이름")), t.nameRequired);
  assert.equal(view.description(view.field("이메일")), t.emailInvalid);
  assert.equal(view.description(view.field("비밀번호")), "8자 이상 입력해 주세요");
  const agree = view.get("checkbox", /만 14세 이상이고 .*이용약관.*에 동의해요/);
  assert.equal(view.description(agree), t.agreeRequired);
  assert.match(view.text, /모으는 정보와 쓰는 곳은 개인정보처리방침에서 볼 수 있어요/);
  assert.equal(view.html.match(/aria-invalid="true"/g)?.length, 4);
  assert.ok(!disabled(view.get("button", "계정 만들기")));
});

test("비밀번호 강도는 막대와 함께 글로도 알린다", () => {
  assert.doesNotMatch(signup().text, /약함|보통|강력함/);
  for (const [pwd, label] of [["abc", "약함"], ["abcdefgh", "약함"], ["Abcdefgh", "보통"], ["Abcdef#1", "강력함"]]) {
    assert.ok(signup({ pwd }).text.includes(label), `${pwd} ${label}`);
  }
});

test("인증 메일을 보내면 가입 제목과 로그인 줄 대신 메일 안내만 남는다", () => {
  const view = signup({ sentTo: email, resendRemaining: 42 });
  assert.equal(view.get("heading").name, "인증 메일을 보냈어요");
  assert.equal(view.get("heading").tag, "h1");
  assert.deepEqual(view.all("button").map((item) => item.name), ["로그인하러 가기", "인증 메일 다시 보내기"]);
  assert.ok(view.text.includes(email));
  assert.match(view.text, /42초 뒤에 다시 보낼 수 있어요/);
  assert.equal(view.get("status").text, "");
  assert.equal(signup({ sentTo: email, error: "보내지 못했어요" }).get("alert").text, "보내지 못했어요");
});

test("비밀번호 찾기는 링크 오류를 알리고, 보낸 뒤에는 주소를 바꾸거나 다시 보낼 수 있다", () => {
  const form = request({}, { callbackError: "other_browser", showStep: true });
  assert.equal(form.get("alert").text, t.forgotCallbackErrors.other_browser);
  assert.match(form.text, /단계 1\/3/);
  assert.ok(disabled(form.get("button", "재설정 링크 보내기")));
  assert.ok(disabled(request({ sending: true }).get("button", "보내는 중…")));

  const sent = request({ sentTo: email, resendRemaining: 5, notice: "메일을 다시 보냈어요." }, { callbackError: "other_browser", showStep: true });
  assert.equal(sent.get("heading").name, "메일을 보냈어요");
  assert.equal(sent.all("alert").length, 0);
  assert.equal(sent.get("status").text, "메일을 다시 보냈어요.");
  assert.ok(disabled(sent.get("button", "다시 보내기")));
  assert.ok(!disabled(sent.get("button", "이메일 바꾸기")));
  assert.match(sent.text, /단계 2\/3.*링크는 지금 이 브라우저에서 열어 주세요.*5초 뒤에.*스팸함/);
  assert.doesNotMatch(request({ sentTo: email }).text, /단계/);
});

test("새 비밀번호는 입력, 완료, 만료된 링크를 나눠 보여 준다", () => {
  const form = reset({ pwd: "short", tooShort: true, mismatch: true, error: "바꾸지 못했어요" }, { compact: true });
  assert.equal(form.description(form.field("새 비밀번호")), "8자 이상 입력해 주세요");
  assert.equal(form.description(form.field("비밀번호 확인")), t.fpEmailNotMatch);
  assert.match(form.text, /단계 3\/3.*재설정 링크는 한 번만 쓸 수 있고/);
  assert.ok(form.all("alert").some((item) => item.text === "바꾸지 못했어요"));
  assert.match(form.html, /<input[^>]*autoComplete="username"[^>]*hidden=""[^>]*value="user@example.invalid"/i);
  assert.ok(disabled(reset({ saving: true }).get("button", "바꾸는 중…")));

  const done = reset({ phase: "done" });
  assert.match(done.get("status").text, /변경 완료/);
  done.get("button", "Dayflow로 이동");

  const invalid = reset({ phase: "invalid" });
  assert.equal(invalid.get("heading").name, "링크를 쓸 수 없어요");
  invalid.get("button", "재설정 링크 다시 받기");
});

test("PC 재설정 화면은 지금 단계를 표시하고, 돌아갈 수 있을 때만 버튼을 둔다", () => {
  const view = render(h(PcRecoveryFrame, { t, step: 1, onBackToLogin: noop, children: null }));
  view.get("region", "비밀번호 재설정 안내");
  assert.deepEqual(view.all("listitem").map((item) => [item.text, item.attrs["aria-current"]]), [
    ["이메일 입력 완료함", undefined], ["2메일 확인", "step"], ["3새 비밀번호", undefined], ["4완료", undefined],
  ]);
  view.get("button", "로그인으로 돌아가기");
  assert.equal(render(h(PcRecoveryFrame, { t, step: 2, children: null })).all("button").length, 0);
});

test("모바일 틀은 로고 링크나 진행 단계를 이름으로 알린다", () => {
  assert.equal(render(h(MobileAuthFrame, { children: null })).get("link", "Dayflow 처음으로").attrs.href, "/");
  const view = render(h(MobileRecoveryFrame, { t, step: 1, backLabel: "뒤로", onBack: noop, children: null }));
  view.get("img", "3단계 중 2단계");
  view.get("button", "뒤로");
  assert.equal(render(h(MobileRecoveryFrame, { t, step: 2, backLabel: "뒤로", children: null })).all("button").length, 0);
});

test("인증 화면마다 h1 은 하나이고, main 은 라우트 레이아웃에만 있다", () => {
  const screens = {
    PCLogin: h(PCLogin, {}), LoginScreen: h(LoginScreen, {}), PCSignup: h(PCSignup, {}), SignupScreen: h(SignupScreen, {}),
    "PCForgot 찾기": h(PCForgot, { mode: "request" }), "ForgotScreen 찾기": h(ForgotScreen, { mode: "request" }),
    "PCForgot 만료": h(PCForgot, { mode: "reset" }), "ForgotScreen 새 비밀번호": h(ForgotScreen, { mode: "reset", recoveryEmail: email }),
  };
  for (const [name, screen] of Object.entries(screens)) {
    const view = render(screen);
    assert.equal(view.all("heading").filter((item) => item.tag === "h1").length, 1, name);
    assert.equal(view.all("main").length, 0, name);
  }
});

test("뼈대 화면은 불러오는 중만 알리고 소개 칸의 링크는 누를 수 없다", () => {
  for (const recoveryStep of [undefined, 0, 2]) {
    const view = render(h(AuthSkeleton, { recoveryStep }));
    assert.match(view.get("status").text, /^불러오는 중이에요/);
    assert.equal(view.all("link").length, 0);
    assert.equal(view.all("heading").length, 0);
  }
});
