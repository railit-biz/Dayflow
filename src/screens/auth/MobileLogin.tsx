import type { AuthScreenProps } from "@/screens/auth/authRoute";
import { AUTH_TEXT } from "@/screens/auth/authText";
import { LoginForm } from "@/screens/auth/LoginForm";
import { MobileAuthFrame } from "@/screens/auth/MobileAuthFrame";
import { useCallbackError, useGoogleSignIn, useLoginForm } from "@/screens/auth/useAuthForms";

export const LoginScreen = ({ lang = "ko", onSwitch, next }: AuthScreenProps & { next?: string }) => {
  const form = useLoginForm();
  const google = useGoogleSignIn(next);
  const callbackError = useCallbackError();

  return (
    <MobileAuthFrame>
      <LoginForm
        t={AUTH_TEXT[lang]}
        form={form}
        google={google}
        callbackError={callbackError}
        onForgot={() => onSwitch?.("forgot")}
        onSignup={() => onSwitch?.("signup")}
      />
    </MobileAuthFrame>
  );
};
