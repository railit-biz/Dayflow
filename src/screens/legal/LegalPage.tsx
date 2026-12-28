import Link from "next/link";
import type { ReactNode } from "react";
import { PRIVACY_PATH, TERMS_PATH, legalValue, missingLegalInfo } from "@/lib/legal";
import styles from "./LegalPage.module.css";

/** 이용약관·개인정보처리방침 공통 틀. */
export function LegalPage({ title, summary, children }: {
  title: string;
  /** 본문을 읽기 전에 보는 핵심 요약 */
  summary: ReactNode[];
  children: ReactNode;
}) {
  const missing = missingLegalInfo();
  return (
    <main className={styles.page}>
      <nav className={styles.nav} aria-label="문서">
        <Link href="/" className={styles.brand}>Dayflow</Link>
        <Link href={TERMS_PATH}>이용약관</Link>
        <Link href={PRIVACY_PATH}>개인정보처리방침</Link>
      </nav>
      <h1 className={styles.title}>{title}</h1>
      <p className={styles.date}>시행일 {legalValue("effectiveDate")}</p>
      {missing.length > 0 && (
        <p className={styles.draft} role="note">
          아직 초안이에요. 정해지지 않은 항목: {missing.join(", ")}
        </p>
      )}
      <section className={styles.summary} aria-label="요약">
        <h2>한눈에 보기</h2>
        <ul>{summary.map((line, i) => <li key={i}>{line}</li>)}</ul>
      </section>
      {children}
    </main>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.section}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

/** 좁은 화면에서도 읽히도록 표 대신 항목 묶음으로 보여 준다. */
export function LegalItems({ items }: { items: ReadonlyArray<{ name: string; body: ReactNode }> }) {
  return (
    <dl className={styles.items}>
      {items.map((item) => (
        <div key={item.name}>
          <dt>{item.name}</dt>
          <dd>{item.body}</dd>
        </div>
      ))}
    </dl>
  );
}
