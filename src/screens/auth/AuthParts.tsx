import { useEffect, useRef, type ReactNode } from "react";
import { Button, DoneMark } from "@/components/ui";
import type { AuthText } from "@/screens/auth/authText";
import styles from "./Auth.module.css";

// 로그인·가입·재설정이 함께 쓰는 조각. 값은 모두 props 로 받는다.

/** 단계가 바뀐 화면의 제목. 나타날 때 포커스를 옮겨 화면이 바뀐 것을 알린다. */
export function FocusTitle({ children }: { children: ReactNode }) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), []);
  return <h1 ref={title} tabIndex={-1} className={styles.title}>{children}</h1>;
}

export function AuthHeading({ eyebrow, title, sub, focus = false }: {
  eyebrow?: string;
  title: string;
  sub: string;
  /** 앞 단계를 대신해 나타난 화면이면 제목으로 포커스를 옮긴다 */
  focus?: boolean;
}) {
  return (
    <div className={styles.heading}>
      {eyebrow && <p className={styles.eyebrow}>{eyebrow}</p>}
      {focus ? <FocusTitle>{title}</FocusTitle> : <h1 className={styles.title}>{title}</h1>}
      <p className={styles.sub}>{sub}</p>
    </div>
  );
}

/** 폼 아래의 "아직 계정이 없으신가요? 가입하기" */
export function AuthSwitch({ question, action, onClick }: { question: string; action: string; onClick?: () => void }) {
  return (
    <p className={styles.switch}>
      {question}
      <button type="button" className={styles.switchAction} onClick={onClick}>{action}</button>
    </p>
  );
}

/** 보내기 버튼 위의 결과 안내. 알림 영역은 글이 없어도 남겨 둔다. */
export function AuthFeedback({ error, notice = null }: { error: string | null; notice?: string | null }) {
  return (
    <>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      <div role="status" className={styles.notice}>{notice}</div>
    </>
  );
}

/** 메일 다시 보내기. 매초 바뀌는 초읽기는 버튼 이름에도 알림 영역에도 넣지 않는다. */
export function ResendButton({ t, label, pendingLabel, pending, remaining, disabled = false, onClick }: {
  t: AuthText;
  label: string;
  pendingLabel: string;
  pending: boolean;
  remaining: number;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <>
      <Button block size="lg" onClick={onClick} disabled={disabled || pending || remaining > 0}>
        {pending ? pendingLabel : label}
      </Button>
      {!pending && remaining > 0 && <p className={styles.waiting}>{t.resendIn(remaining)}</p>}
    </>
  );
}

/** 메일을 보낸 뒤의 화면 (가입 확인·비밀번호 재설정 공용). children 은 버튼. */
export function MailSent({ eyebrow, title, email, sub, strong, error, notice, spam, children }: {
  eyebrow?: string;
  title: string;
  email: string;
  sub: string;
  /** 꼭 지켜야 하는 안내 한 줄 */
  strong?: string;
  error: string | null;
  notice: string | null;
  spam: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.sentPage}>
      <div className={styles.sent}>
        <DoneMark />
        {eyebrow && <p className={styles.eyebrow}>{eyebrow}</p>}
        <FocusTitle>{title}</FocusTitle>
        <p className={styles.email}>{email}</p>
        <p className={styles.sub}>{sub}</p>
        {strong && <p className={styles.strong}>{strong}</p>}
      </div>
      <div>
        <AuthFeedback error={error} notice={notice} />
        <div className={styles.actions}>{children}</div>
      </div>
      <p className={styles.spam}>{spam}</p>
    </div>
  );
}
