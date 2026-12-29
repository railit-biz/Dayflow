"use client";

import { useRef, useState } from "react";
import { useAuth } from "@/data/auth";
import { resetRecoveredPassword } from "@/lib/auth/recovery-actions";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/flow";
import { FALLBACK_ERROR, isEmail } from "./authForm";
import { useCooldown } from "./useAuthShared";

/** 비밀번호 찾기 — 재설정 메일 요청 */
export function usePasswordResetRequest() {
  const { sendPasswordReset } = useAuth();
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  /** 메일을 보낸 주소. 값이 있으면 '메일 확인' 단계. */
  const [sentTo, setSentTo] = useState<string | null>(null);
  const cooldown = useCooldown();
  const delivering = useRef(false);

  const canSend = isEmail(email) && !sending;

  const deliver = async (to: string): Promise<boolean> => {
    if (delivering.current) return false;
    delivering.current = true;
    setError(null);
    setNotice(null);
    setSending(true);
    try {
      const r = await sendPasswordReset(to);
      if (!r.ok) {
        setError(r.message ?? "메일을 보내지 못했어요.");
        return false;
      }
      cooldown.start();
      return true;
    } catch (e) {
      console.error("[forgot] sendPasswordReset threw", e);
      setError(FALLBACK_ERROR);
      return false;
    } finally {
      delivering.current = false;
      setSending(false);
    }
  };

  const send = async () => {
    if (!canSend) return;
    const to = email.trim();
    if (await deliver(to)) setSentTo(to);
  };

  const resend = async () => {
    if (!sentTo || sending || cooldown.remaining > 0) return;
    if (await deliver(sentTo)) setNotice("메일을 다시 보냈어요.");
  };

  /** 주소를 잘못 적었을 때 첫 단계로. */
  const changeEmail = () => {
    setSentTo(null);
    setError(null);
    setNotice(null);
  };

  return {
    email,
    setEmail,
    sending,
    canSend,
    send,
    error,
    notice,
    sentTo,
    resend,
    resendRemaining: cooldown.remaining,
    changeEmail,
  };
}

export type PasswordResetRequest = ReturnType<typeof usePasswordResetRequest>;

export type NewPasswordPhase = "invalid" | "form" | "done";

/** 새 비밀번호 — 재설정 메일 링크로 들어온 세션에서 */
export function useNewPasswordForm(recoveryEmail: string | null) {
  const [pwd, setPwd] = useState("");
  const [pwd2, setPwd2] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [expired, setExpired] = useState(false);
  const pending = useRef(false);

  const phase: NewPasswordPhase = done
    ? "done"
    : recoveryEmail === null || expired ? "invalid" : "form";

  const tooShort = pwd.length > 0 && pwd.length < MIN_PASSWORD_LENGTH;
  const mismatch = pwd2.length > 0 && pwd !== pwd2;
  const canSubmit =
    phase === "form" && pwd.length >= MIN_PASSWORD_LENGTH && pwd === pwd2 && !saving;

  const submit = async () => {
    if (!canSubmit || pending.current) return;
    pending.current = true;
    setError(null);
    setSaving(true);
    try {
      const r = await resetRecoveredPassword(pwd);
      if (r.ok) {
        setPwd("");
        setPwd2("");
        setDone(true);
      } else if (r.expired) setExpired(true);
      else setError(r.message ?? "비밀번호를 바꾸지 못했어요.");
    } catch (e) {
      console.error("[reset] updatePassword threw", e);
      setError(FALLBACK_ERROR);
    } finally {
      pending.current = false;
      setSaving(false);
    }
  };

  return {
    phase,
    /** 비밀번호 관리자가 새 비밀번호를 어느 계정에 저장할지 알도록 숨은 username 칸에 넣는다. */
    email: recoveryEmail ?? "",
    pwd,
    setPwd,
    pwd2,
    setPwd2,
    tooShort,
    mismatch,
    canSubmit,
    saving,
    submit,
    error,
  };
}

export type NewPasswordForm = ReturnType<typeof useNewPasswordForm>;
