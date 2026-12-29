"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/data/auth";
import { isAuthCallbackError, toAuthCallbackError, type AuthCallbackError } from "@/lib/auth/flow";

/** 재발송 버튼을 다시 누를 수 있을 때까지 (Supabase 메일 발송 제한 대비). */
const RESEND_COOLDOWN_SEC = 60;

/**
 * /auth/callback 이 붙여 보낸 실패 사유(?error=). Supabase 가 해시(#error_code=…)로
 * 돌려보낸 경우도 읽는다. 화면은 하이드레이션 이후에만 그려지므로 window 를 바로 읽어도 된다.
 */
export function useCallbackError(): AuthCallbackError | null {
  const [code] = useState<AuthCallbackError | null>(() => {
    if (typeof window === "undefined") return null;
    const q = new URLSearchParams(window.location.search).get("error");
    if (isAuthCallbackError(q)) return q;
    const h = new URLSearchParams(window.location.hash.slice(1));
    const raw = h.get("error_code") ?? h.get("error");
    return raw ? toAuthCallbackError(raw) : null;
  });
  return code;
}

/** 재발송 쿨다운. remaining 이 0 이면 다시 보낼 수 있다. */
export function useCooldown() {
  const [until, setUntil] = useState(0);
  const [now, setNow] = useState(0);
  const remaining = Math.max(0, Math.ceil((until - now) / 1000));
  useEffect(() => {
    if (remaining <= 0) return;
    const t = setTimeout(() => setNow(Date.now()), 1000);
    return () => clearTimeout(t);
  }, [remaining, now]);
  const start = useCallback((sec: number = RESEND_COOLDOWN_SEC) => {
    const n = Date.now();
    setNow(n);
    setUntil(n + sec * 1000);
  }, []);
  return { remaining, start };
}

/** 구글 로그인 시작. 성공하면 구글로 떠나므로 pending 을 유지한다. */
export function useGoogleSignIn(next?: string) {
  const { signInWithGoogle } = useAuth();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const redirecting = useRef(false);

  // 구글 화면에서 '뒤로'로 돌아오면 bfcache 가 pending 상태 그대로 복원한다 → 버튼을 다시 살린다.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) {
        redirecting.current = false;
        setPending(false);
      }
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  const start = async () => {
    if (redirecting.current) return;
    redirecting.current = true;
    setError(null);
    setPending(true);
    try {
      const r = await signInWithGoogle(next);
      if (r.ok) return;
      setError(r.message ?? "구글 로그인을 시작하지 못했어요.");
    } catch {
      setError("구글 로그인을 시작하지 못했어요. 잠시 후 다시 시도해 주세요.");
    }
    redirecting.current = false;
    setPending(false);
  };
  return { start, pending, error };
}

export type GoogleSignIn = ReturnType<typeof useGoogleSignIn>;
