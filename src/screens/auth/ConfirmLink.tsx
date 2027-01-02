import { Button } from "@/components/ui";
import { AUTH_CALLBACK_PATH } from "@/lib/auth/flow";
import { AuthHeading } from "@/screens/auth/AuthParts";
import auth from "./Auth.module.css";
import styles from "./ConfirmLink.module.css";

export interface ConfirmLinkProps {
  /** 그대로 콜백에 보낼 링크의 값 */
  fields: Array<[name: string, value: string]>;
  recovery: boolean;
  /** 지금 로그인한 계정 */
  currentEmail: string | null;
}

/** 메일 링크로 로그인하기 전의 확인. 링크를 여는 것만으로 다른 계정에 로그인되지 않게 한다. */
export function ConfirmLink({ fields, recovery, currentEmail }: ConfirmLinkProps) {
  return (
    <div className={styles.screen}>
      <form className={styles.form} method="post" action={AUTH_CALLBACK_PATH}>
        <AuthHeading
          title={recovery ? "새 비밀번호를 만들까요?" : "메일 링크로 로그인할까요?"}
          sub="계속하면 메일을 받은 계정으로 로그인해요. 직접 요청한 메일이 아니면 취소해 주세요."
        />
        {currentEmail && (
          <p className={styles.current}>지금 {currentEmail} 계정으로 로그인돼 있어요. 계속하면 메일을 받은 계정으로 바뀔 수 있어요.</p>
        )}
        {fields.map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
        <div className={auth.actions}>
          <Button block variant="primary" size="lg" type="submit">계속하기</Button>
          <Button block size="lg" href={currentEmail ? "/dashboard" : "/login"}>취소</Button>
        </div>
      </form>
    </div>
  );
}
