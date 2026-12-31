import { useState, type KeyboardEvent } from "react";
import { Button } from "@/components/ui";
import { AgreeCheck } from "@/screens/auth/AgreeCheck";
import { AuthField } from "@/screens/auth/AuthField";
import { AuthFeedback, AuthHeading, AuthSwitch } from "@/screens/auth/AuthParts";
import type { AuthText } from "@/screens/auth/authText";
import { GoogleStart } from "@/screens/auth/GoogleStart";
import { AgreeText, PrivacyNote } from "@/screens/auth/LegalConsent";
import { PasswordField } from "@/screens/auth/PasswordField";
import { SignupSent } from "@/screens/auth/SignupSent";
import type { GoogleSignIn, SignupField, SignupFormState } from "@/screens/auth/useAuthForms";
import styles from "./Auth.module.css";

const FIELD_NAMES: Record<SignupField, string> = {
  name: "name",
  email: "email",
  pwd: "new-password",
  agree: "agree",
};

export interface SignupFormProps {
  t: AuthText;
  form: SignupFormState;
  google: GoogleSignIn;
  onLogin?: () => void;
}

/** 가입 화면의 내용. 인증 메일을 보낸 뒤에는 제목부터 아래 줄까지 모두 메일 안내로 바뀐다. */
export function SignupForm({ t, form, google, onLogin }: SignupFormProps) {
  const [showPwd, setShowPwd] = useState(false);
  const busy = form.submitting || google.pending;
  const preventCompositionSubmit = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" && event.nativeEvent.isComposing) event.preventDefault();
  };

  const submit = async (element: HTMLFormElement) => {
    const missing = await form.submit();
    if (!missing) return;
    const field = element.elements.namedItem(FIELD_NAMES[missing]);
    if (field instanceof HTMLInputElement) field.focus();
  };

  if (form.sentTo) {
    return (
      <SignupSent
        t={t}
        email={form.sentTo}
        onResend={form.resend}
        resending={form.resending}
        resendRemaining={form.resendRemaining}
        notice={form.notice}
        error={form.error}
        onLogin={onLogin}
      />
    );
  }

  return (
    <>
      <AuthHeading title={t.signupTitle} sub={t.signupSub} />
      <GoogleStart t={t} pending={google.pending} disabled={busy} onStart={google.start} />
      <form
        className={styles.fields}
        noValidate
        aria-busy={busy}
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy) void submit(event.currentTarget);
        }}
      >
        <AuthField
          label={t.name}
          name="name"
          autoComplete="name"
          value={form.name}
          onChange={(e) => form.setName(e.target.value)}
          onKeyDown={preventCompositionSubmit}
          placeholder={t.namePlaceholder}
          error={form.fieldErrors.name ? t.nameRequired : null}
          disabled={busy}
        />
        <AuthField
          label={t.email}
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          value={form.email}
          onChange={(e) => form.setEmail(e.target.value)}
          onKeyDown={preventCompositionSubmit}
          placeholder="you@example.com"
          error={form.fieldErrors.email ? t.emailInvalid : null}
          disabled={busy}
        />
        <PasswordField
          t={t}
          label={t.password}
          name="new-password"
          autoComplete="new-password"
          value={form.pwd}
          onChange={(e) => form.setPwd(e.target.value)}
          onKeyDown={preventCompositionSubmit}
          placeholder={t.pwdPlaceholder}
          error={form.fieldErrors.pwd ? t.pwdTooShort : null}
          disabled={busy}
          shown={showPwd}
          onToggle={() => setShowPwd((s) => !s)}
          strength
        />
        <div className={styles.apart}>
          <AgreeCheck
            name="agree"
            checked={form.agree}
            onChange={form.setAgree}
            disabled={busy}
            error={form.fieldErrors.agree ? t.agreeRequired : null}
            requiredLabel={t.required}
            note={<PrivacyNote />}
          >
            <AgreeText />
          </AgreeCheck>
        </div>
        <div className={styles.apart}>
          <AuthFeedback error={form.error ?? google.error} />
          <Button block variant="primary" size="lg" type="submit" disabled={busy}>
            {form.submitting ? t.creating : t.create}
          </Button>
        </div>
      </form>
      <AuthSwitch question={t.haveAccount} action={t.login} onClick={onLogin} />
    </>
  );
}
