"use client";

import { useRef, useState } from "react";
import { useAuth } from "@/data/auth";
import { FALLBACK_ERROR, firstInvalidField, invalidSignupFields, type SignupField } from "./authForm";
import { useCooldown } from "./useAuthShared";

export function useSignupForm() {
  const { signUp, resendSignupConfirmation } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pwd, setPwd] = useState("");
  const [agree, setAgree] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  /** 인증 메일을 보낸 주소. 값이 있으면 '메일 확인' 상태를 그린다. */
  const [sentTo, setSentTo] = useState<string | null>(null);
  const cooldown = useCooldown();
  const resendPending = useRef(false);
  const submitPending = useRef(false);
  const [resending, setResending] = useState(false);

  // 한 번 눌러 본 뒤부터 칸마다 무엇이 빠졌는지 보여 준다.
  const invalid = invalidSignupFields({ name, email, pwd, agree });
  const fieldErrors = {
    name: attempted && invalid.name,
    email: attempted && invalid.email,
    pwd: attempted && invalid.pwd,
    agree: attempted && invalid.agree,
  };

  /** 빠진 칸이 있으면 보내지 않고 그중 첫 칸을 돌려준다. */
  const submit = async (): Promise<SignupField | null> => {
    if (submitPending.current) return null;
    setAttempted(true);
    setError(null);
    const missing = firstInvalidField(invalid);
    if (missing) return missing;
    submitPending.current = true;
    setSubmitting(true);
    try {
      const r = await signUp(email.trim(), pwd, name.trim());
      if (!r.ok) {
        setError(r.message ?? "가입에 실패했어요.");
      } else if (r.needsEmailConfirmation) {
        setSentTo(email.trim());
        cooldown.start();
      } else {
        // 세션이 바로 생긴 경우: 라우트가 대시보드로 보낸다.
        return null;
      }
    } catch (e) {
      console.error("[signup] signUp threw", e);
      setError(FALLBACK_ERROR);
    }
    submitPending.current = false;
    setSubmitting(false);
    return null;
  };

  const resend = async () => {
    if (!sentTo || resendPending.current || cooldown.remaining > 0) return;
    resendPending.current = true;
    setResending(true);
    setError(null);
    setNotice(null);
    try {
      const r = await resendSignupConfirmation(sentTo);
      if (r.ok) {
        setNotice("메일을 다시 보냈어요.");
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
    name,
    setName,
    email,
    setEmail,
    pwd,
    setPwd,
    agree,
    setAgree,
    fieldErrors,
    submitting,
    submit,
    error,
    notice,
    sentTo,
    resend,
    resending,
    resendRemaining: cooldown.remaining,
  };
}

export type SignupFormState = ReturnType<typeof useSignupForm>;
