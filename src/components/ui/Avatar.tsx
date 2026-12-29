import { cx } from "./cx";
import styles from "./Avatar.module.css";

// 사용자 사진 또는 이름 첫 글자. 이름은 옆 글자로 전하므로 낭독되지 않는다.

const SIZE_CLASS = { 36: styles.s36, 48: styles.s48, 56: styles.s56, 64: styles.s64 };

export interface AvatarProps {
  /** 사진이 없을 때 첫 글자를 쓴다. 비어 있으면 fallback. */
  name: string;
  src?: string | null;
  size?: keyof typeof SIZE_CLASS;
  fallback?: string;
  className?: string;
}

export function Avatar({ name, src, size = 36, fallback = "D", className }: AvatarProps) {
  return (
    <span aria-hidden="true" className={cx(styles.avatar, SIZE_CLASS[size], className)}>
      {src ? <img src={src} alt="" referrerPolicy="no-referrer" /> : (Array.from(name.trim())[0] ?? fallback).toUpperCase()}
    </span>
  );
}
