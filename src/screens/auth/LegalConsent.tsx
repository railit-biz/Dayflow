import type { ReactNode } from "react";
import { PRIVACY_PATH, TERMS_PATH } from "@/lib/legal";
import styles from "./LegalConsent.module.css";

// 적던 가입 정보가 사라지지 않도록 새 탭에서 연다.
const DocLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer" className={styles.link} aria-label={`${children} (새 탭에서 열기)`}>{children}</a>
);
const terms = <DocLink href={TERMS_PATH}>이용약관</DocLink>;
const privacy = <DocLink href={PRIVACY_PATH}>개인정보처리방침</DocLink>;

/** 이메일 가입의 동의 문구. */
export const AgreeText = () => <>만 14세 이상이고 {terms}에 동의해요</>;

/** 동의 칸 아래 안내. */
export const PrivacyNote = () => <p className={styles.note}>모으는 정보와 쓰는 곳은 {privacy}에서 볼 수 있어요.</p>;

/** 구글 버튼은 처음 쓰는 사람을 바로 가입시키므로 버튼 옆에 같은 조건을 알린다. */
export const GoogleConsent = () => (
  <p className={`${styles.note} ${styles.center}`}>
    구글로 처음 시작하면 만 14세 이상이고 {terms}에 동의한 것으로 봐요. {privacy}도 확인해 주세요.
  </p>
);
