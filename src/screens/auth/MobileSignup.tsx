import type { AuthScreenProps } from "@/screens/auth/authRoute";
import { AUTH_TEXT } from "@/screens/auth/authText";
import { MobileAuthFrame } from "@/screens/auth/MobileAuthFrame";
import { SignupForm } from "@/screens/auth/SignupForm";
import { useGoogleSignIn, useSignupForm } from "@/screens/auth/useAuthForms";

export const SignupScreen = ({ lang = "ko", onSwitch }: AuthScreenProps) => {
  const form = useSignupForm();
  const google = useGoogleSignIn();

  return (
    <MobileAuthFrame centered={form.sentTo !== null}>
      <SignupForm t={AUTH_TEXT[lang]} form={form} google={google} onLogin={() => onSwitch?.("login")} />
    </MobileAuthFrame>
  );
};
