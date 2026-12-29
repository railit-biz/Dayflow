"use client";

import { createPortal } from "react-dom";
import { EditorContent } from "@tiptap/react";
import { cx } from "@/components/ui/cx";
import { memoUpdatedLabel } from "@/data/memos";
import { FormatToolbar } from "./FormatToolbar";
import { MemoActions } from "./MemoActions";
import type { MemoEditorProps } from "./MemoEditor";
import { MemoMeta } from "./MemoMeta";
import { MemoNotices } from "./MemoNotices";
import { MemoStatusLine } from "./MemoStatusLine";
import { MemoTitle } from "./MemoTitle";
import { saveStatusText } from "./memoStatus";
import { useMemoBody } from "./useMemoBody";
import { useMemoEditing } from "./useMemoEditing";
import { useMemoLink } from "./useMemoLink";
import styles from "./MemoEditor.module.css";

/** 편집기 조립. PC 는 도구 → 제목 → 본문 → 상태, 모바일(compact)은 제목 → 본문 → 상태 → 서식 순서다. */
export default function RichTextEditor({
  memo, onDeleted, onSaved, flushBeforeLeave, onPendingChange, compact = false, actionsSlot, footRef, className,
}: MemoEditorProps) {
  const editing = useMemoEditing(memo, { onDeleted, onSaved, flushBeforeLeave, onPendingChange });
  const { active, save } = editing;
  const { editor, tools, stats, imageError } = useMemoBody({ body: active.body, compact, onChange: editing.stageBody });
  const link = useMemoLink(active.id);
  const updatedLabel = memoUpdatedLabel(active);

  const actions = (
    <MemoActions
      memo={active}
      updatedLabel={updatedLabel}
      stats={stats}
      copied={link.copied}
      deletePending={editing.deletePending}
      deleteButton={editing.deleteButton}
      compact={compact}
      onPin={(pinned) => save({ pinned })}
      onStar={(starred) => save({ starred })}
      onCopyLink={() => void link.copy()}
      onDelete={() => void editing.deleteMemo()}
    />
  );
  const toolbar = <FormatToolbar groups={tools} compact={compact} />;

  return (
    <div inert={editing.deletePending} className={cx(styles.editor, compact && styles.compact, compact && styles.touch, className)}>
      {actionsSlot && createPortal(actions, actionsSlot)}
      {(!compact || !actionsSlot) && (
        <div className={styles.bar}>
          {!compact && toolbar}
          {!actionsSlot && actions}
        </div>
      )}
      <MemoNotices
        saveError={editing.saveError}
        imageError={imageError}
        deleteError={editing.deleteError}
        onRetrySave={() => void editing.flush()}
      />
      <div className={styles.paper}>
        <MemoTitle
          value={active.title}
          onChange={editing.stageTitle}
          onCommit={editing.commitTitle}
          onEnter={() => {
            editing.commitTitle();
            editor?.commands.focus("start");
          }}
        />
        <MemoMeta
          folder={active.folder}
          tags={active.tags}
          updatedLabel={compact ? updatedLabel : undefined}
          onFolder={(folder) => save({ folder })}
          onAddTag={editing.addTag}
          onRemoveTag={editing.removeTag}
        />
        <EditorContent editor={editor} className={styles.bodyHost} />
      </div>
      <div ref={footRef} className={styles.foot}>
        <MemoStatusLine
          status={saveStatusText(editing.status, editing.pending)}
          stats={stats}
          updatedLabel={compact ? undefined : updatedLabel}
        />
        {compact && toolbar}
      </div>
    </div>
  );
}
