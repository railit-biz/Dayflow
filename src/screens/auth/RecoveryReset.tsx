import { useState } from "react";
import { Icon } from "@/components/Icon";
import { Button, DoneMark } from "@/components/ui";
import { AuthFeedback, AuthHeading, FocusTitle } from "@/screens/auth/AuthParts";
import type { AuthText } from "@/screens/auth/authText";
import { PasswordField } from "@/screens/auth/PasswordField";
import { submitOnEnter, type NewPasswordForm } from "@/screens/auth/useAuthForms";
import styles from "./Auth.module.css";

export interface RecoveryResetProps {
  t: AuthText;
  form: NewPasswordForm;
  /** 모바일: 제목 위에 "단계 3/3", 버튼 위에 링크 안내 (PC 는 왼쪽 칸에 있다) */
  compact?: boolean;
  autoFocus?: boolean;
  onRequestAgain?: () => void;
  onDone?: () => void;
}

/** 새 비밀번호의 내용: 만료된 링크 · 입력 · 완료. */
export function RecoveryReset({ t, form, compact = false, autoFocus = false, onRequestAgain, onDone }: RecoveryResetProps) {
  const [showPwd, setShowPwd] = useState(false);
  const onEnter = submitOnEnter(() => void form.submit());

  if (form.phase === "invalid") {
    return (
      <>
        <AuthHeading title={t.fpInvalidTitle} sub={t.fpInvalidSub} focus />
        <Button block variant="primary" size="lg" onClick={onRequestAgain}>{t.fpRequestAgain}</Button>
      </>
    );
  }

  if (form.phase === "done") {
    return (
      <>
        <div role="status" className={styles.sent}>
          <DoneMark />
          <FocusTitle>{t.fpResetDone}</FocusTitle>
          <p className={styles.sub}>{t.fpResetDoneSub}</p>
        </div>
        <Button block variant="primary" size="lg" onClick={onDone}>{t.fpGoDashboard}</Button>
      </>
    );
  }

  return (
    <>
      <AuthHeading eyebrow={compact ? `${t.fpStep} 3/3` : undefined} title={t.fpResetTitle} sub={t.fpResetSub} />
      <div className={styles.fields}>
        {/* 비밀번호 관리자용 계정 힌트 (보이지 않음) */}
        <input type="email" name="username" autoComplete="username" value={form.email} readOnly hidden />
        <PasswordField
          t={t}
          label={t.fpNewPwd}
          name="new-password"
          autoComplete="new-password"
          value={form.pwd}
          onChange={(e) => form.setPwd(e.target.value)}
          onKeyDown={onEnter}
          placeholder={t.pwdPlaceholder}
          error={form.tooShort ? t.pwdTooShort : null}
          readOnly={form.saving}
          autoFocus={autoFocus}
          shown={showPwd}
          onToggle={() => setShowPwd((s) => !s)}
          strength
        />
        <PasswordField
          t={t}
          label={t.fpNewPwd2}
          name="confirm-password"
          autoComplete="new-password"
          value={form.pwd2}
          onChange={(e) => form.setPwd2(e.target.value)}
          onKeyDown={onEnter}
          error={form.mismatch ? t.fpEmailNotMatch : null}
          readOnly={form.saving}
          shown={showPwd}
        />
      </div>
      {compact && <p className={styles.tip}><Icon name="info" size={18} />{t.fpSecurityTip}</p>}
      <div>
        <AuthFeedback error={form.error} />
        <Button block variant="primary" size="lg" disabled={!form.canSubmit} onClick={form.submit}>
          {form.saving ? t.fpResetting : t.fpReset}
        </Button>
      </div>
    </>
  );
}
