import { useState } from "react";
import { Button, Checkbox, TextLink } from "@/components/ui";
import { AuthField } from "@/screens/auth/AuthField";
import { AuthFeedback, AuthHeading, AuthSwitch, ResendButton } from "@/screens/auth/AuthParts";
import type { AuthText } from "@/screens/auth/authText";
import { GoogleStart } from "@/screens/auth/GoogleStart";
import { PasswordField } from "@/screens/auth/PasswordField";
import { isEmail, submitOnEnter, type GoogleSignIn, type LoginFormState } from "@/screens/auth/useAuthForms";
import type { AuthCallbackError } from "@/lib/auth/flow";
import styles from "./Auth.module.css";

export interface LoginFormProps {
  t: AuthText;
  form: LoginFormState;
  google: GoogleSignIn;
  /** 메일 링크나 구글에서 돌아오며 실패한 사유 */
  callbackError: AuthCallbackError | null;
  /** PC 만: 제목 위 작은 글자와 "아이디 기억하기" */
  wide?: boolean;
  onForgot?: () => void;
  onSignup?: () => void;
}

export function LoginForm({ t, form, google, callbackError, wide = false, onForgot, onSignup }: LoginFormProps) {
  const [showPwd, setShowPwd] = useState(false);
  const [emailTouched, setEmailTouched] = useState(false);
  const busy = form.submitting || form.resending || google.pending;
  const onEnter = submitOnEnter(() => { if (!busy) void form.submit(); });

  return (
    <>
      <AuthHeading eyebrow={wide ? t.loginEyebrow : undefined} title={t.loginTitle} sub={t.loginSub} />
      <GoogleStart t={t} pending={google.pending} disabled={busy} onStart={google.start} />

      <div aria-busy={busy} className={styles.fields}>
        <AuthField
          label={t.email}
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          value={form.email}
          onChange={(e) => form.setEmail(e.target.value)}
          onKeyDown={onEnter}
          onBlur={() => setEmailTouched(true)}
          placeholder="you@example.com"
          error={emailTouched && form.email.trim() && !isEmail(form.email) ? t.emailInvalid : null}
          readOnly={busy}
        />
        <PasswordField
          t={t}
          label={t.password}
          name="password"
          autoComplete="current-password"
          value={form.pwd}
          onChange={(e) => form.setPwd(e.target.value)}
          onKeyDown={onEnter}
          placeholder="••••••••"
          readOnly={busy}
          shown={showPwd}
          onToggle={() => setShowPwd((s) => !s)}
        />
      </div>

      <div className={styles.options}>
        {wide && (
          <Checkbox
            label={t.rememberEmail}
            className={styles.remember}
            checked={form.remember}
            disabled={busy}
            onChange={(e) => form.setRemember(e.target.checked)}
          />
        )}
        <TextLink className={styles.forgot} onClick={onForgot}>{t.forgot}</TextLink>
      </div>

      <div>
        <AuthFeedback
          error={form.error ?? google.error ?? (callbackError && t.loginCallbackErrors[callbackError])}
          notice={form.notice}
        />
        <div className={styles.actions}>
          {form.unconfirmed && (
            <ResendButton
              t={t}
              label={t.resendConfirm}
              pendingLabel={t.resending}
              pending={form.resending}
              remaining={form.resendRemaining}
              disabled={busy}
              onClick={form.resendConfirmation}
            />
          )}
          <Button block variant="primary" size="lg" onClick={form.submit} disabled={!form.canSubmit || busy}>
            {form.submitting ? t.signingIn : t.signin}
          </Button>
        </div>
      </div>

      <AuthSwitch question={t.noAccount} action={t.signup} onClick={onSignup} />
    </>
  );
}
