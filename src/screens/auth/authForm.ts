import type { KeyboardEvent } from "react";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/flow";

// 인증 폼의 계산. 상태와 API 호출은 use*.ts 훅이 맡는다.

export const FALLBACK_ERROR = "문제가 생겼어요. 잠시 후 다시 시도해 주세요.";
export const LOGIN_INPUT_ERROR = "이메일과 비밀번호를 확인해 주세요.";

export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

/** 로그인은 길이를 따지지 않는다. 최소 길이를 올리기 전에 만든 짧은 비밀번호도 쓸 수 있어야 한다. */
export const canSubmitLogin = (email: string, pwd: string) => isEmail(email) && pwd.length > 0;

const SIGNUP_FIELDS = ["name", "email", "pwd", "agree"] as const;
export type SignupField = (typeof SIGNUP_FIELDS)[number];

export const invalidSignupFields = (values: { name: string; email: string; pwd: string; agree: boolean }): Record<SignupField, boolean> => ({
  name: !values.name.trim(),
  email: !isEmail(values.email),
  pwd: values.pwd.length < MIN_PASSWORD_LENGTH,
  agree: !values.agree,
});

/** 화면 순서대로 처음 잘못된 칸. 모두 맞으면 null. */
export const firstInvalidField = (invalid: Record<SignupField, boolean>): SignupField | null =>
  SIGNUP_FIELDS.find((field) => invalid[field]) ?? null;

/** Enter 로 보내기. 한글을 조합하는 중의 Enter 는 글자를 확정하는 키라 보내지 않는다. */
export const submitOnEnter = (submit: () => void) => (event: KeyboardEvent<HTMLInputElement>) => {
  if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
  event.preventDefault();
  submit();
};
