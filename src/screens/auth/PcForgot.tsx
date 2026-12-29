import type { ReactNode } from "react";
import { Icon } from "@/components/Icon";
import { Button } from "@/components/ui";
import type { AuthScreenProps } from "@/screens/auth/authRoute";
import { AUTH_TEXT, type AuthText } from "@/screens/auth/authText";
import { RecoveryPanel } from "@/screens/auth/PcRecoveryPanel";
import { RecoveryRequest } from "@/screens/auth/RecoveryRequest";
import { RecoveryReset } from "@/screens/auth/RecoveryReset";
import { useCallbackError, useNewPasswordForm, usePasswordResetRequest } from "@/screens/auth/useAuthForms";
import styles from "./PcAuth.module.css";

// 비밀번호 재설정 (PC). 4단계: 이메일 입력 → 메일 확인 → 새 비밀번호 → 완료.
// - mode="request" (/forgot): 1·2단계. 재설정 메일을 실제로 보낸다.
// - mode="reset" (/reset-password): 3·4단계. 메일 링크가 만든 세션으로 비밀번호를 바꾼다.
export interface ForgotScreenProps extends AuthScreenProps {
  mode: "request" | "reset";
  /** 재설정 완료 후 이동 (라우트가 대시보드로 보낸다) */
  onDone?: () => void;
  recoveryEmail?: string | null;
}

export const PCForgot = (props: ForgotScreenProps) =>
  props.mode === "reset" ? <PcReset {...props} /> : <PcRequest {...props} />;

function PcRequest({ lang = "ko", onSwitch }: ForgotScreenProps) {
  const t = AUTH_TEXT[lang];
  const req = usePasswordResetRequest();
  const callbackError = useCallbackError();
  return (
    <PcRecoveryFrame t={t} step={req.sentTo ? 1 : 0} onBackToLogin={() => onSwitch?.("login")}>
      <RecoveryRequest t={t} req={req} callbackError={callbackError} autoFocus />
    </PcRecoveryFrame>
  );
}

function PcReset({ lang = "ko", onSwitch, onDone, recoveryEmail = null }: ForgotScreenProps) {
  const t = AUTH_TEXT[lang];
  const form = useNewPasswordForm(recoveryEmail);
  return (
    <PcRecoveryFrame
      t={t}
      step={form.phase === "done" ? 3 : 2}
      onBackToLogin={form.phase === "invalid" ? () => onSwitch?.("login") : undefined}
    >
      <RecoveryReset t={t} form={form} autoFocus onRequestAgain={() => onSwitch?.("forgot")} onDone={onDone} />
    </PcRecoveryFrame>
  );
}

export function PcRecoveryFrame({ t, step, onBackToLogin, children }: {
  t: AuthText;
  step: number;
  /** 있으면 왼쪽 위에 '로그인으로 돌아가기' */
  onBackToLogin?: () => void;
  children: ReactNode;
}) {
  return (
    <div className={styles.screen}>
      <RecoveryPanel t={t} step={step} />
      <div className={styles.recoveryForm}>
        <div className={styles.back}>
          {onBackToLogin && (
            <Button variant="ghost" onClick={onBackToLogin}><Icon name="chevronLeft" size={16} />{t.fpBackToLogin}</Button>
          )}
        </div>
        <div className={styles.recoveryBody}><div className={styles.column}>{children}</div></div>
      </div>
    </div>
  );
}
