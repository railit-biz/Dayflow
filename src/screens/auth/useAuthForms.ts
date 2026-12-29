"use client";

// 인증 화면 동작의 입구 (PC·모바일 공용).
// 화면은 모양만 나누고 계산(authForm)과 상태·API 호출(use*)은 여기서 같이 쓴다.

export { MIN_PASSWORD_LENGTH } from "@/lib/auth/flow";
export * from "./authForm";
export * from "./useAuthShared";
export * from "./useLoginForm";
export * from "./usePasswordReset";
export * from "./useSignupForm";
