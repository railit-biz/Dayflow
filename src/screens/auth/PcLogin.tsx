import type { AuthScreenProps } from "@/screens/auth/authRoute";
import { AUTH_TEXT } from "@/screens/auth/authText";
import { LoginForm } from "@/screens/auth/LoginForm";
import { BrandPanel } from "@/screens/auth/PcBrandPanel";
import { useCallbackError, useGoogleSignIn, useLoginForm } from "@/screens/auth/useAuthForms";
import styles from "./PcAuth.module.css";

export const PCLogin = ({ lang = "ko", onSwitch, next }: AuthScreenProps & { next?: string }) => {
  const t = AUTH_TEXT[lang];
  const form = useLoginForm({ remember: true });
  const google = useGoogleSignIn(next);
  const callbackError = useCallbackError();

  return (
    <div className={styles.screen}>
      <BrandPanel t={t} />
      <div className={styles.formPanel}>
        <div className={styles.column}>
          <LoginForm
            t={t}
            form={form}
            google={google}
            callbackError={callbackError}
            wide
            onForgot={() => onSwitch?.("forgot")}
            onSignup={() => onSwitch?.("signup")}
          />
        </div>
      </div>
    </div>
  );
};
