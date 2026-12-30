"use client";

import { useRef, useState } from "react";
import { useAuth } from "@/data/auth";
import { canSubmitLogin, FALLBACK_ERROR, LOGIN_INPUT_ERROR } from "./authForm";
import { useCooldown } from "./useAuthShared";

const REMEMBER_KEY = "dayflow.rememberedEmail";

function readRememberedEmail() {
  try {
    return typeof window === "undefined" ? "" : (window.localStorage.getItem(REMEMBER_KEY) ?? "");
  } catch {
    return "";
  }
}

function rememberEmail(email: string | null) {
  try {
    if (email) window.localStorage.setItem(REMEMBER_KEY, email);
    else window.localStorage.removeItem(REMEMBER_KEY);
  } catch {
    // 브라우저 저장소를 사용할 수 없어도 로그인은 끝까지 진행한다.
  }
}

export function useLoginForm({ remember: withRemember = false } = {}) {
  const { signIn, resendSignupConfirmation } = useAuth();
  const [rememberedEmail] = useState(() => withRemember ? readRememberedEmail() : "");
  const [email, setEmail] = useState(rememberedEmail);
  const [pwd, setPwd] = useState("");
  const [remember, setRemember] = useState(!!rememberedEmail);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  /** 이메일 인증 전 계정 — 인증 메일 재발송 버튼을 보여 준다. */
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null);
  const cooldown = useCooldown();
  const resendPending = useRef(false);
  const submitPending = useRef(false);
  const [resending, setResending] = useState(false);
  const unconfirmed = unconfirmedEmail !== null && unconfirmedEmail === email.trim();

  const submit = async () => {
    if (submitPending.current || resendPending.current) return;
    setNotice(null);
    if (!canSubmitLogin(email, pwd)) {
      setError(LOGIN_INPUT_ERROR);
      return;
    }
    submitPending.current = true;
    setError(null);
    setUnconfirmedEmail(null);
    setSubmitting(true);
    try {
      const r = await signIn(email.trim(), pwd);
      if (r.ok) {
        if (withRemember) rememberEmail(remember ? email.trim() : null);
        // 성공하면 라우트가 대시보드로 보낸다. 그 사이 다시 누르지 않게 submitting 유지.
        return;
      }
      setError(r.message ?? "로그인에 실패했어요.");
      if (r.code === "email_not_confirmed") setUnconfirmedEmail(email.trim());
    } catch (e) {
      console.error("[login] signIn threw", e);
      setError(FALLBACK_ERROR);
    }
    submitPending.current = false;
    setSubmitting(false);
  };

  const resendConfirmation = async () => {
    if (!unconfirmedEmail || !unconfirmed || submitPending.current || resendPending.current || cooldown.remaining > 0) return;
    resendPending.current = true;
    setResending(true);
    setError(null);
    setNotice(null);
    try {
      const r = await resendSignupConfirmation(unconfirmedEmail);
      if (r.ok) {
        setNotice("인증 메일을 다시 보냈어요. 메일의 링크를 누른 뒤 로그인해 주세요.");
        cooldown.start();
      } else {
        setError(r.message ?? FALLBACK_ERROR);
      }
    } catch {
      setError(FALLBACK_ERROR);
    } finally {
      resendPending.current = false;
      setResending(false);
    }
  };

  return {
    email,
    setEmail,
    pwd,
    setPwd,
    remember,
    setRemember,
    submitting,
    submit,
    error,
    notice,
    unconfirmed,
    resendConfirmation,
    resending,
    resendRemaining: cooldown.remaining,
  };
}

export type LoginFormState = ReturnType<typeof useLoginForm>;
