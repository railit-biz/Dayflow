import { useMemo, useState } from "react";
import { useMemoFacets, useMemos } from "@/data/memos";
import { useStickyNotes } from "@/data/sticky-notes";
import { memoFolderItems } from "@/screens/memo/memoList";
import { filterMemos } from "@/screens/memo/memoSearch";
import type { MemoDoc, StickyNote } from "@/types";
import { MemoList, StickyRail } from "./MemoView";
import styles from "./Memo.module.css";

export interface MobileMemoProps {
  /** 메모 항목을 눌렀을 때. 편집 화면(MemoEditor)은 MobileApp 이 붙인다. */
  onOpenMemo: (memo: MemoDoc) => void;
  /** "새 메모" 를 눌렀을 때. */
  onNewMemo: () => void;
  /** 스티커를 누르거나(수정) 빈 칸을 눌렀을 때(undefined = 새 스티커). */
  onOpenSticky: (note?: StickyNote) => void;
}

export const MobileMemo = ({ onOpenMemo, onNewMemo, onOpenSticky }: MobileMemoProps) => {
  const [folder, setFolder] = useState("all");
  const { all, status } = useMemos();
  const facets = useMemoFacets();
  const { data: stickies, quota } = useStickyNotes();
  // PC 와 같은 규칙: 고정한 메모가 먼저, 나머지는 원래 순서.
  const memos = useMemo(() => filterMemos(all, folder, "", "updated"), [all, folder]);

  return (
    <div className={styles.wrap}>
      <StickyRail
        notes={stickies}
        limit={quota.limit}
        canAdd={quota.canAdd}
        overMessage={stickies.length > quota.limit ? quota.message : undefined}
        onOpen={onOpenSticky}
      />
      <MemoList
        memos={memos}
        status={status}
        folders={memoFolderItems(facets)}
        folder={folder}
        onFolder={setFolder}
        onOpen={onOpenMemo}
        onNew={onNewMemo}
      />
    </div>
  );
};
