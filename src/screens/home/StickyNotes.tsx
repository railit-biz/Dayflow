"use client";

import { useRef, type ReactNode } from "react";
import { Icon } from "@/components/Icon";
import { Desk } from "@/components/Paper";
import { Button, Card } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { STICKY_COLORS } from "@/data/sticky-notes";
import type { StickyColor, StickyNote } from "@/types";
import { SaveError } from "./BoardPanel";
import { DailyLogCard } from "./DailyLogCard";
import { PinnedInfoCard } from "./PinnedInfoCard";
import { StickyCard } from "./StickyCard";
import { useDeskBoard, type StickyDraft } from "./useDeskBoard";
import styles from "./StickyNotes.module.css";

/** 내 보드 — 스티커 메모 · 오늘의 한 줄 · 자주 쓰는 정보를 한 판에 붙여 둔다. */
export function DeskBoard() {
  return <DeskBoardView {...useDeskBoard()} papers={<><DailyLogCard onBoard /><PinnedInfoCard onBoard /></>} />;
}

export interface DeskBoardViewProps {
  notes: readonly StickyNote[];
  quota: { limit: number; canAdd: boolean; message: string };
  /** 새 스티커에 쓸 색 */
  color: StickyColor;
  setColor: (color: StickyColor) => void;
  creating: boolean;
  addFailed: boolean;
  add: () => Promise<void>;
  patch: (id: StickyNote["id"], change: StickyDraft) => Promise<void>;
  remove: (id: StickyNote["id"]) => Promise<void>;
  /** 스티커 아래에 놓는 종이들 */
  papers?: ReactNode;
}

export function DeskBoardView({
  notes, quota, color, setColor, creating, addFailed, add, patch, remove, papers,
}: DeskBoardViewProps) {
  const addButton = useRef<HTMLButtonElement>(null);
  return (
    <Card
      as="section"
      padding="none"
      className={styles.deskBoard}
      heading="내 보드"
      actions={
        <>
          <span className={styles.count}>
            스티커 {notes.length} / {quota.limit}
          </span>
          <div className={styles.colorPick} role="group" aria-label="새 스티커 색">
            {STICKY_COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                className={cx(styles.swatch, styles[c.value])}
                aria-pressed={color === c.value}
                aria-label={c.label}
                title={c.label}
                onClick={() => setColor(c.value)}
              />
            ))}
          </div>
          <Button
            ref={addButton}
            size="sm"
            onClick={() => void add()}
            disabled={creating || !quota.canAdd}
            title={quota.message || undefined}
          >
            <Icon name="plus" size={16} />
            스티커
          </Button>
        </>
      }
    >
      <Desk className={styles.surface}>
        {notes.length > quota.limit && <p className={styles.quota} role="status">{quota.message}</p>}
        {addFailed && <SaveError onRetry={() => void add()} />}
        {notes.length === 0 ? (
          <button type="button" className={styles.emptySlot} onClick={() => void add()} disabled={creating}>
            <Icon name="plus" size={16} />
            스티커 메모 붙이기
          </button>
        ) : (
          <ul className={styles.board}>
            {notes.map((n) => (
              <StickyCard key={n.id} note={n} onRemove={remove} onPatch={patch} addButton={addButton} />
            ))}
          </ul>
        )}
        <div className={styles.papers}>{papers}</div>
      </Desk>
    </Card>
  );
}
