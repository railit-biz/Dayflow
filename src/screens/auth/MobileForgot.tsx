import { AUTH_TEXT } from "@/screens/auth/authText";
import { MobileRecoveryFrame } from "@/screens/auth/MobileAuthFrame";
import type { ForgotScreenProps } from "@/screens/auth/PcForgot";
import { RecoveryRequest } from "@/screens/auth/RecoveryRequest";
import { RecoveryReset } from "@/screens/auth/RecoveryReset";
import { useCallbackError, useNewPasswordForm, usePasswordResetRequest } from "@/screens/auth/useAuthForms";

// 비밀번호 재설정 (모바일). 진행 점 3개: 이메일 → 메일 확인 → 새 비밀번호.
// mode 는 PCForgot 과 같다 (request = /forgot, reset = /reset-password).
export const ForgotScreen = (props: ForgotScreenProps) =>
  props.mode === "reset" ? <MobileReset {...props} /> : <MobileRequest {...props} />;

function MobileRequest({ lang = "ko", onSwitch }: ForgotScreenProps) {
  const t = AUTH_TEXT[lang];
  const req = usePasswordResetRequest();
  const callbackError = useCallbackError();
  return (
    <MobileRecoveryFrame
      t={t}
      step={req.sentTo ? 1 : 0}
      backLabel={req.sentTo ? t.back : t.fpBackToLogin}
      onBack={req.sentTo ? req.changeEmail : () => onSwitch?.("login")}
    >
      <RecoveryRequest t={t} req={req} callbackError={callbackError} showStep />
    </MobileRecoveryFrame>
  );
}

function MobileReset({ lang = "ko", onSwitch, onDone, recoveryEmail = null }: ForgotScreenProps) {
  const t = AUTH_TEXT[lang];
  const form = useNewPasswordForm(recoveryEmail);
  return (
    <MobileRecoveryFrame
      t={t}
      step={2}
      backLabel={t.fpBackToLogin}
      onBack={form.phase === "invalid" ? () => onSwitch?.("login") : undefined}
    >
      <RecoveryReset t={t} form={form} compact onRequestAgain={() => onSwitch?.("forgot")} onDone={onDone} />
    </MobileRecoveryFrame>
  );
}
