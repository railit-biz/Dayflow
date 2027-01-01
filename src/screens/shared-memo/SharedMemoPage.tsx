import Link from "next/link";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/ui";
import { sharedMemoDate } from "@/lib/memo-share";
import type { SharedMemo } from "@/lib/shared-memo";
import { SharedMemoBody } from "./SharedMemoBody";
import styles from "./SharedMemoPage.module.css";

function Frame({ children }: { children: ReactNode }) {
  return (
    <main className={styles.page}>
      <header className={styles.head}>
        <Link href="/" className={styles.brand}>Dayflow</Link>
        <span>읽기 전용</span>
      </header>
      {children}
    </main>
  );
}

/** 공유받은 사람이 보는 화면. 제목, 마지막 수정일, 본문만 있다. */
export function SharedMemoPage({ memo }: { memo: SharedMemo }) {
  return (
    <Frame>
      <article className={styles.paper}>
        <h1 className={styles.title}>{memo.title.trim() || "제목 없음"}</h1>
        <p className={styles.date}>마지막 수정 {sharedMemoDate(memo.updatedAt)}</p>
        <SharedMemoBody body={memo.body} />
      </article>
    </Frame>
  );
}

export const SharedMemoMissing = () => (
  <Frame><EmptyState title="열 수 없는 링크예요" description="공유가 꺼졌거나 주소가 잘못됐어요. 링크를 보낸 사람에게 확인해 주세요." /></Frame>
);

export const SharedMemoFailed = () => (
  <Frame><EmptyState role="alert" title="메모를 불러오지 못했어요" description="잠시 후 새로고침해 주세요." /></Frame>
);
