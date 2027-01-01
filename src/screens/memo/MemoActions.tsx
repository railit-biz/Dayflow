import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { Icon } from "@/components/Icon";
import { IconButton } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { memoFolderLabel } from "@/data/memos";
import type { MemoDoc } from "@/types";
import { MemoSharePanel } from "./MemoSharePanel";
import type { MemoStats } from "./memoStatus";
import type { MemoShare } from "./useMemoShare";
import styles from "./MemoEditor.module.css";

export interface MemoActionsProps {
  memo: Pick<MemoDoc, "pinned" | "starred" | "folder" | "tags">;
  updatedLabel: string;
  stats: MemoStats;
  share: MemoShare;
  deletePending: boolean;
  deleteButton?: RefObject<HTMLButtonElement | null>;
  compact: boolean;
  onPin: (pinned: boolean) => void;
  onStar: (starred: boolean) => void;
  onDelete: () => void;
}

/** 고정 · 즐겨찾기 · 정보 · 공유 · 삭제. PC 는 도구 줄 오른쪽, 모바일은 화면 머리에 놓인다. */
export function MemoActions({
  memo, updatedLabel, stats, share, deletePending, deleteButton, compact, onPin, onStar, onDelete,
}: MemoActionsProps) {
  const panelId = useId();
  const [open, setOpen] = useState<"info" | "share" | null>(null);
  const infoButton = useRef<HTMLButtonElement>(null);
  const shareButton = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const opener = open === "share" ? shareButton : infoButton;
  const close = () => {
    setOpen(null);
    opener.current?.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (!open) return;
    panel.current?.focus({ preventScroll: true });
    // 모바일 편집 화면(useDialog)이 document 에서 Esc 를 받아 메모를 닫으므로 캡처 단계에서 먼저 처리한다.
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.isComposing || event.defaultPrevented) return;
      // 위에 다른 모달이 열려 있으면 그 모달이 먼저 닫힌다.
      const modal = event.target instanceof Element ? event.target.closest('[aria-modal="true"]') : null;
      if (modal && !modal.contains(panel.current)) return;
      event.preventDefault();
      setOpen(null);
      opener.current?.focus({ preventScroll: true });
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  }, [open, opener]);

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
        aria-expanded={open === "info"} aria-controls={open === "info" ? panelId : undefined}
        onClick={() => setOpen(open === "info" ? null : "info")}>
        <Icon name="history" size={size} />
      </IconButton>
      <IconButton ref={shareButton} size="sm" variant="ghost" aria-label="메모 공유" title="공유"
        aria-expanded={open === "share"} aria-controls={open === "share" ? panelId : undefined}
        onClick={() => {
          if (open !== "share") void share.load();
          setOpen(open === "share" ? null : "share");
        }}>
        <Icon name="share" size={size} />
      </IconButton>
      <IconButton ref={deleteButton} size="sm" variant="ghost" className={styles.danger} aria-label="메모 삭제" title="삭제"
        disabled={deletePending} onClick={onDelete}>
        <Icon name="trash" size={size} />
      </IconButton>

      {open && (
        <>
          <button type="button" className={styles.infoScrim} aria-label={open === "share" ? "메모 공유 닫기" : "메모 정보 닫기"} onClick={close} />
          <div ref={panel} id={panelId} tabIndex={-1} className={styles.info} role="dialog" aria-label={open === "share" ? "메모 공유" : "메모 정보"}>
            <p className={styles.infoTitle}>{open === "share" ? "메모 공유" : "이 메모 정보"}</p>
            {open === "share" ? <MemoSharePanel {...share} /> : (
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
            )}
          </div>
        </>
      )}
    </div>
  );
}
