import { Button } from "@/components/ui";
import { MailSent, ResendButton } from "@/screens/auth/AuthParts";
import type { AuthText } from "@/screens/auth/authText";

export interface SignupSentProps {
  t: AuthText;
  email: string;
  onResend: () => void;
  resending: boolean;
  resendRemaining: number;
  notice: string | null;
  error: string | null;
  onLogin?: () => void;
}

// 가입 후 '인증 메일 확인' 상태 (PC·모바일 공용).
export const SignupSent = ({ t, email, onResend, resending, resendRemaining, notice, error, onLogin }: SignupSentProps) => (
  <MailSent title={t.signupSentTitle} email={email} sub={t.signupSentSub} error={error} notice={notice} spam={t.checkSpam}>
    <Button block variant="primary" size="lg" onClick={onLogin}>{t.goLogin}</Button>
    <ResendButton
      t={t}
      label={t.resendConfirm}
      pendingLabel={t.resending}
      pending={resending}
      remaining={resendRemaining}
      onClick={onResend}
    />
  </MailSent>
);
