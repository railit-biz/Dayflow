import { useState } from "react";
import { Button } from "@/components/ui";
import { AuthField } from "@/screens/auth/AuthField";
import { AuthFeedback, AuthHeading, MailSent, ResendButton } from "@/screens/auth/AuthParts";
import type { AuthText } from "@/screens/auth/authText";
import { isEmail, submitOnEnter, type PasswordResetRequest } from "@/screens/auth/useAuthForms";
import type { AuthCallbackError } from "@/lib/auth/flow";

export interface RecoveryRequestProps {
  t: AuthText;
  req: PasswordResetRequest;
  /** 재설정 링크를 확인하다 실패하고 돌아온 사유 */
  callbackError: AuthCallbackError | null;
  /** 모바일: 제목 위에 "단계 1/3" */
  showStep?: boolean;
  autoFocus?: boolean;
}

/** 비밀번호 찾기의 내용: 이메일 입력 → 메일 확인. */
export function RecoveryRequest({ t, req, callbackError, showStep = false, autoFocus = false }: RecoveryRequestProps) {
  const [emailTouched, setEmailTouched] = useState(false);
  // 메일을 보낸 화면에서 되돌아오면 누른 버튼이 사라진다. 그때는 이메일 칸으로 포커스를 보낸다.
  const [wasSent, setWasSent] = useState(false);
  if (req.sentTo && !wasSent) setWasSent(true);

  if (req.sentTo) {
    return (
      <MailSent
        eyebrow={showStep ? `${t.fpStep} 2/3` : undefined}
        title={t.fpSentTitle}
        email={req.sentTo}
        sub={t.fpSentSub}
        strong={t.fpSameBrowser}
        error={req.error}
        notice={req.notice}
        spam={t.fpCheckSpam}
      >
        <ResendButton
          t={t}
          label={t.fpResend}
          pendingLabel={t.fpSending}
          pending={req.sending}
          remaining={req.resendRemaining}
          onClick={req.resend}
        />
        <Button block variant="ghost" onClick={req.changeEmail} disabled={req.sending}>{t.fpChangeEmail}</Button>
      </MailSent>
    );
  }

  return (
    <>
      <AuthHeading eyebrow={showStep ? `${t.fpStep} 1/3` : undefined} title={t.fpTitle} sub={t.fpSub} />
      <AuthField
        label={t.email}
        type="email"
        name="email"
        autoComplete="email"
        inputMode="email"
        value={req.email}
        onChange={(e) => req.setEmail(e.target.value)}
        onKeyDown={submitOnEnter(() => void req.send())}
        onBlur={() => setEmailTouched(true)}
        placeholder="you@example.com"
        error={emailTouched && req.email.trim() && !isEmail(req.email) ? t.emailInvalid : null}
        readOnly={req.sending}
        autoFocus={autoFocus || wasSent}
      />
      <div>
        <AuthFeedback error={req.error ?? (callbackError && t.forgotCallbackErrors[callbackError])} />
        <Button block variant="primary" size="lg" disabled={!req.canSend} onClick={req.send}>
          {req.sending ? t.fpSending : t.fpSend}
        </Button>
      </div>
    </>
  );
}
