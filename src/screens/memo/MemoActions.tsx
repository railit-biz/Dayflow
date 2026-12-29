import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { Icon } from "@/components/Icon";
import { IconButton } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { memoFolderLabel } from "@/data/memos";
import type { MemoDoc } from "@/types";
import type { MemoStats } from "./memoStatus";
import styles from "./MemoEditor.module.css";

export interface MemoActionsProps {
  memo: Pick<MemoDoc, "pinned" | "starred" | "folder" | "tags">;
  updatedLabel: string;
  stats: MemoStats;
  copied: boolean;
  deletePending: boolean;
  deleteButton?: RefObject<HTMLButtonElement | null>;
  compact: boolean;
  onPin: (pinned: boolean) => void;
  onStar: (starred: boolean) => void;
  onCopyLink: () => void;
  onDelete: () => void;
}

/** 고정 · 즐겨찾기 · 정보 · 링크 복사 · 삭제. PC 는 도구 줄 오른쪽, 모바일은 화면 머리에 놓인다. */
export function MemoActions({
  memo, updatedLabel, stats, copied, deletePending, deleteButton, compact, onPin, onStar, onCopyLink, onDelete,
}: MemoActionsProps) {
  const infoId = useId();
  const [infoOpen, setInfoOpen] = useState(false);
  const infoButton = useRef<HTMLButtonElement>(null);
  const infoPanel = useRef<HTMLDivElement>(null);
  const closeInfo = () => {
    setInfoOpen(false);
    infoButton.current?.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (!infoOpen) return;
    infoPanel.current?.focus({ preventScroll: true });
    // 모바일 편집 화면(useDialog)이 document 에서 Esc 를 받아 메모를 닫으므로 캡처 단계에서 먼저 처리한다.
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.isComposing || event.defaultPrevented) return;
      // 위에 다른 모달이 열려 있으면 그 모달이 먼저 닫힌다.
      const modal = event.target instanceof Element ? event.target.closest('[aria-modal="true"]') : null;
      if (modal && !modal.contains(infoPanel.current)) return;
      event.preventDefault();
      setInfoOpen(false);
      infoButton.current?.focus({ preventScroll: true });
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, [infoOpen]);

  const size = compact ? 18 : 16;
  const pinLabel = memo.pinned ? "고정 해제" : "고정";
  const starLabel = memo.starred ? "즐겨찾기 해제" : "즐겨찾기";
  return (
    <div inert={deletePending} className={cx(styles.actions, compact && styles.touch)} role="group" aria-label="메모 동작">
      <IconButton size="sm" variant="ghost" aria-label={pinLabel} title={pinLabel} aria-pressed={memo.pinned}
        onClick={() => onPin(!memo.pinned)}>
        <Icon name={memo.pinned ? "pinFilled" : "pin"} size={size} />
      </IconButton>
      <IconButton size="sm" variant="ghost" aria-label={starLabel} title={starLabel} aria-pressed={memo.starred}
        onClick={() => onStar(!memo.starred)}>
        <Icon name={memo.starred ? "starFilled" : "star"} size={size} />
      </IconButton>
      <IconButton ref={infoButton} size="sm" variant="ghost" aria-label="메모 정보" title="메모 정보"
        aria-expanded={infoOpen} aria-controls={infoOpen ? infoId : undefined}
        onClick={() => setInfoOpen((open) => !open)}>
        <Icon name="history" size={size} />
      </IconButton>
      <IconButton size="sm" variant="ghost" aria-label={copied ? "링크를 복사했어요" : "이 메모 링크 복사"}
        title={copied ? "복사했어요" : "이 메모로 바로 오는 링크 복사 (로그인한 나만 열 수 있어요)"}
        onClick={onCopyLink}>
        {/* PC 는 서식의 링크와 한 줄에 놓여 다른 그림을 쓴다. */}
        <Icon name={copied ? "check" : compact ? "link" : "copy"} size={size} />
      </IconButton>
      <IconButton ref={deleteButton} size="sm" variant="ghost" className={styles.danger} aria-label="메모 삭제" title="삭제"
        disabled={deletePending} onClick={onDelete}>
        <Icon name="trash" size={size} />
      </IconButton>

      {infoOpen && (
        <>
          <button type="button" className={styles.infoScrim} aria-label="메모 정보 닫기" onClick={closeInfo} />
          <div ref={infoPanel} id={infoId} tabIndex={-1} className={styles.info} role="dialog" aria-label="메모 정보">
            <p className={styles.infoTitle}>이 메모 정보</p>
            <dl className={styles.infoList}>
              <dt>마지막 편집</dt>
              <dd>{updatedLabel}</dd>
              <dt>분량</dt>
              <dd>{stats.chars}자 · {stats.words}단어</dd>
              <dt>읽는 시간</dt>
              <dd>약 {stats.minutes}분</dd>
              <dt>폴더</dt>
              <dd>{memoFolderLabel(memo.folder)}</dd>
              <dt>태그</dt>
              <dd>{memo.tags.length === 0 ? "—" : memo.tags.map((tag) => `#${tag}`).join(" ")}</dd>
            </dl>
          </div>
        </>
      )}
    </div>
  );
}
