import type { ReactNode } from "react";
import { ActionControl, type ActionButtonProps, type ActionLinkProps } from "./ActionControl";
import { cx } from "./cx";
import styles from "./TextLink.module.css";

// 밑줄 글자 링크 — 카드 머리의 "캘린더", "전체 거래", 알림 줄의 "확인하기".
// href 를 주면 링크, 아니면 버튼. 터치 기기에서는 보이는 크기 그대로 누르는 자리만 44px 로 넓어진다.

interface TextLinkOwnProps {
  className?: string;
  children?: ReactNode;
}

export type TextLinkProps = TextLinkOwnProps &
  (Omit<ActionButtonProps, keyof TextLinkOwnProps> | Omit<ActionLinkProps, keyof TextLinkOwnProps>);

export function TextLink({ className, ...props }: TextLinkProps) {
  return <ActionControl {...props} className={cx(styles.link, className)} />;
}
