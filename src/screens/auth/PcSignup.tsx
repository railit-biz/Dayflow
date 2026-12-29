import type { AuthScreenProps } from "@/screens/auth/authRoute";
import { AUTH_TEXT } from "@/screens/auth/authText";
import { BrandPanel } from "@/screens/auth/PcBrandPanel";
import { SignupForm } from "@/screens/auth/SignupForm";
import { useGoogleSignIn, useSignupForm } from "@/screens/auth/useAuthForms";
import styles from "./PcAuth.module.css";

export const PCSignup = ({ lang = "ko", onSwitch }: AuthScreenProps) => {
  const t = AUTH_TEXT[lang];
  const form = useSignupForm();
  const google = useGoogleSignIn();

  return (
    <div className={styles.screen}>
      <BrandPanel t={t} />
      <div className={styles.formPanel}>
        <div className={styles.column}>
          <SignupForm t={t} form={form} google={google} onLogin={() => onSwitch?.("login")} />
        </div>
      </div>
    </div>
  );
};
