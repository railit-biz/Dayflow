import { useEffect, useRef } from "react";
import { Button } from "@/components/ui";
import type { AuthText } from "@/screens/auth/authText";

// 가입 후 '인증 메일 확인' 상태 (PC·모바일 공용).
export const SignupSent = ({
  t,
  email,
  onResend,
  resending,
  resendRemaining,
  notice,
  error,
  onLogin,
}: {
  t: AuthText;
  email: string;
  onResend: () => void;
  resending: boolean;
  resendRemaining: number;
  notice: string | null;
  error: string | null;
  onLogin?: () => void;
}) => {
  const ink = "var(--ink)";
  const mute = "var(--ink-2)";
  const title = useRef<HTMLHeadingElement>(null);
  // 폼이 이 화면으로 바뀐 것을 알린다. 초읽기가 매초 바뀌므로 전체를 알림 영역으로 두지 않는다.
  useEffect(() => title.current?.focus(), []);

  return (
    <div
      style={{ display: "flex", flexDirection: "column", gap: 16, color: ink }}
    >
      <h2
        ref={title}
        tabIndex={-1}
        style={{
          outline: "none",
          fontSize: 22,
          fontWeight: 800,
          letterSpacing: "-0.02em",
          margin: 0,
        }}
      >
        {t.signupSentTitle}
      </h2>
      <div
        style={{
          alignSelf: "flex-start",
          maxWidth: "100%",
          padding: "8px 14px",
          background: "var(--surface)",
          border: "1px solid var(--line)",
          borderRadius: "var(--radius-pill)",
          fontSize: 13,
          fontWeight: 600,
          overflowWrap: "anywhere",
        }}
      >
        {email}
      </div>
      <p style={{ fontSize: 13, color: mute, margin: 0, lineHeight: 1.6 }}>
        {t.signupSentSub}
      </p>
      {/* 알림 영역은 먼저 있어야 나중에 채운 글을 읽어 준다. 비어 있을 때는 줄 간격을 되돌려 자리를 없앤다. */}
      <div role="status" style={{ fontSize: 12, color: "var(--success)", lineHeight: 1.5, marginTop: notice ? 0 : -16 }}>
        {notice}
      </div>
      {error && (
        <div role="alert" style={{ fontSize: 12, color: "var(--alert)", lineHeight: 1.5 }}>
          {error}
        </div>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <Button block variant="primary" onClick={onLogin}>
          {t.goLogin} →
        </Button>
        <Button block
          variant="secondary"
          onClick={onResend}
          disabled={resending || resendRemaining > 0}
        >
          {resending ? t.resending : resendRemaining > 0 ? t.resendIn(resendRemaining) : t.resendConfirm}
        </Button>
      </div>
      <p style={{ fontSize: 12, color: mute, margin: 0, lineHeight: 1.5 }}>
        {t.checkSpam}
      </p>
    </div>
  );
};
