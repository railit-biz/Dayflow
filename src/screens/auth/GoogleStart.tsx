import { Button } from "@/components/ui";
import type { AuthText } from "@/screens/auth/authText";
import { GoogleIcon } from "@/screens/auth/GoogleIcon";
import { GoogleConsent } from "@/screens/auth/LegalConsent";
import styles from "./Auth.module.css";

/** 구글로 시작하는 버튼과 가입 조건 안내, 아래 폼과 나누는 "또는". */
export const GoogleStart = ({ t, pending, disabled, onStart }: {
  t: AuthText;
  pending: boolean;
  disabled: boolean;
  onStart: () => void;
}) => (
  <>
    <div className={styles.google}>
      <Button block size="lg" disabled={disabled} onClick={onStart}>
        <GoogleIcon /> {pending ? t.googleRedirecting : t.google}
      </Button>
      <GoogleConsent />
    </div>
    <div className={styles.divider}>{t.or}</div>
  </>
);
