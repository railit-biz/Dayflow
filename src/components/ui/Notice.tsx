import type { HTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";
import styles from "./Notice.module.css";

// 화면 안의 알림 한 줄. 사라지지 않는 안내에 쓴다(저장 결과는 모바일 showToast, 폼 오류는 Field).
// 나중에 나타나는 안내면 role 을 준다: 알림은 "status", 바로 알아야 하는 실패는 "alert".
// 처음부터 있는 설명은 role 없이 두거나 "note".

export type NoticeTone = "neutral" | "alert";

interface NoticeOwnProps {
  /** 왼쪽 아이콘 (<Icon name="repeat" size={18} />) */
  icon?: ReactNode;
  /** alert: 테두리와 아이콘이 --alert. 글자는 그대로 --ink */
  tone?: NoticeTone;
  /** 오른쪽 링크나 버튼 (TextLink, Button size="sm") */
  action?: ReactNode;
  className?: string;
  children?: ReactNode;
}

export type NoticeProps = NoticeOwnProps & Omit<HTMLAttributes<HTMLDivElement>, keyof NoticeOwnProps>;

export function Notice({ icon, tone = "neutral", action, className, children, ...rest }: NoticeProps) {
  return (
    <div {...rest} className={cx(styles.notice, tone === "alert" && styles.alert, className)}>
      {icon && <span className={styles.icon}>{icon}</span>}
      <div className={styles.text}>{children}</div>
      {action && <div className={styles.action}>{action}</div>}
    </div>
  );
}
