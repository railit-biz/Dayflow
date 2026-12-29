import { Icon } from "@/components/Icon";
import { ResizableSticky } from "@/components/ResizableSticky";
import { Button, Card, Row, RowList } from "@/components/ui";
import a11y from "@/components/ui/visuallyHidden.module.css";
import { memoExcerpt, memoUpdatedLabel } from "@/data/memos";
import { stickyDateLabel } from "@/data/sticky-notes";
import type { Status } from "@/data/store";
import { memoTitle, type MemoFolderItem } from "@/screens/memo/memoList";
import { ChipFilter } from "@/screens/mobile/shared/ChipRow";
import { MobileListState } from "@/screens/mobile/shared/MobileScreenState";
import type { MemoDoc, StickyNote } from "@/types";
import styles from "./Memo.module.css";

export interface StickyRailProps {
  notes: readonly StickyNote[];
  limit: number;
  canAdd: boolean;
  /** 한도를 넘겨 가진 경우의 안내 */
  overMessage?: string;
  onOpen: (note?: StickyNote) => void;
}

/** 스티커 줄. 누르면 고치기 시트, 자리가 남으면 끝에 빈 칸이 있다. */
export function StickyRail({ notes, limit, canAdd, overMessage, onOpen }: StickyRailProps) {
  return (
    <section aria-labelledby="m-sticky-h">
      <h2 id="m-sticky-h" className={styles.stickyHeading}>
        스티커 <span className={styles.stickyCount}>{notes.length} / {limit}</span>
      </h2>
      {overMessage && <p role="status" className={styles.overMessage}>{overMessage}</p>}
      <ul className={styles.stickyRail}>
        {notes.map((note) => (
          <ResizableSticky key={note.id} note={note} mobile>
            <button type="button" className={`${styles.sticky} ${styles[note.color] ?? styles.yellow}`} onClick={() => onOpen(note)}>
              {note.title && <span className={styles.stickyTitle}>{note.title}</span>}
              <span className={styles.stickyBody}>{note.text}</span>
              <span className={styles.stickyFoot}>{stickyDateLabel(note)}</span>
            </button>
          </ResizableSticky>
        ))}
        {canAdd && (
          <li>
            <button type="button" className={`${styles.sticky} ${styles.stickyAdd}`} onClick={() => onOpen()}>
              <Icon name="plus" size={20} />
              스티커 붙이기
            </button>
          </li>
        )}
      </ul>
    </section>
  );
}

export interface MemoListProps {
  memos: readonly MemoDoc[];
  status: Status;
  folders: readonly MemoFolderItem[];
  folder: string;
  onFolder: (id: string) => void;
  onOpen: (memo: MemoDoc) => void;
  onNew: () => void;
}

/** 폴더 칩과 메모 목록. */
export function MemoList({ memos, status, folders, folder, onFolder, onOpen, onNew }: MemoListProps) {
  return (
    <section className={styles.memos} aria-labelledby="m-memo-h">
      <div className={styles.listHead}>
        <h2 id="m-memo-h">메모</h2>
        <Button variant="primary" onClick={onNew}>
          <Icon name="plus" size={16} />새 메모
        </Button>
      </div>
      <ChipFilter
        aria-label="폴더"
        value={folder}
        onChange={onFolder}
        options={folders.map(({ id, label, count }) => ({
          value: id,
          label: <>{label} <span className={styles.chipCount}>{count}</span></>,
        }))}
      />
      {memos.length === 0 ? (
        <MobileListState
          status={status}
          loading="메모를 불러오고 있어요…"
          error="메모를 불러오지 못했어요"
          empty={{ title: "메모가 없어요", description: "떠오른 생각을 바로 적어두세요." }}
        />
      ) : (
        <Card padding="none" className={styles.card}>
          <RowList aria-labelledby="m-memo-h">
            {memos.map((memo) => {
              const excerpt = memoExcerpt(memo, 90);
              return (
                <li key={memo.id}>
                  <Row
                    height={68}
                    onClick={() => onOpen(memo)}
                    title={
                      <span className={styles.rowTitle}>
                        {memo.pinned && (
                          <>
                            <Icon name="pinFilled" size={14} />
                            <span className={a11y.visuallyHidden}>고정됨 </span>
                          </>
                        )}
                        <span className={styles.rowName}>{memoTitle(memo)}</span>
                        {memo.starred && (
                          <>
                            <Icon name="starFilled" size={16} />
                            <span className={a11y.visuallyHidden}> 즐겨찾기</span>
                          </>
                        )}
                      </span>
                    }
                    sub={<><span className={styles.rowTime}>{memoUpdatedLabel(memo)}</span>{excerpt && ` · ${excerpt}`}</>}
                  />
                </li>
              );
            })}
          </RowList>
        </Card>
      )}
    </section>
  );
}
