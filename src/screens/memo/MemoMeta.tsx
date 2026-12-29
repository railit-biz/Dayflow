import { useId, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import a11y from "@/components/ui/visuallyHidden.module.css";
import { MEMO_REAL_FOLDERS, memoFolderLabel } from "@/data/memos";
import styles from "./MemoEditor.module.css";

export interface MemoMetaProps {
  folder: string;
  tags: readonly string[];
  /** 주면 폴더 옆에 최종 편집 시각을 적는다(모바일). PC 는 바닥 줄에 있다. */
  updatedLabel?: string;
  onFolder: (folder: string) => void;
  onAddTag: (tag: string) => void;
  onRemoveTag: (tag: string) => void;
}

/** 제목 아래의 폴더와 태그. */
export function MemoMeta({ folder, tags, updatedLabel, onFolder, onAddTag, onRemoveTag }: MemoMetaProps) {
  const folderId = useId();
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const open = () => {
    setAdding(true);
    setDraft("");
    requestAnimationFrame(() => input.current?.focus());
  };
  const close = () => {
    setDraft("");
    setAdding(false);
  };
  const commit = () => {
    const tag = draft.trim().replace(/^#+/, "");
    close();
    if (tag) onAddTag(tag);
  };
  const known = MEMO_REAL_FOLDERS.some(({ id }) => id === folder);

  return (
    <div className={styles.meta}>
      <div className={styles.folderRow}>
        <label htmlFor={folderId} className={a11y.visuallyHidden}>폴더</label>
        <span className={styles.folderSelect}>
          <Icon name="folder" size={14} />
          <select id={folderId} value={folder} onChange={(event) => onFolder(event.target.value)}>
            {MEMO_REAL_FOLDERS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            {!known && <option value={folder}>{memoFolderLabel(folder)}</option>}
          </select>
          <Icon name="chevronDown" size={14} />
        </span>
        {updatedLabel !== undefined && <span className={styles.updated}>최종 편집 {updatedLabel}</span>}
      </div>
      <div className={styles.tags} role="group" aria-label="태그 목록">
        {tags.map((tag) => (
          <span key={tag} className={styles.tag}>
            #{tag}
            <button type="button" onClick={() => onRemoveTag(tag)} aria-label={`${tag} 태그 빼기`}>
              <Icon name="x" size={12} />
            </button>
          </span>
        ))}
        {adding ? (
          <input
            ref={input}
            className={styles.tagInput}
            value={draft}
            aria-label="새 태그"
            placeholder="태그 입력 후 Enter"
            onChange={(event) => setDraft(event.target.value)}
            onBlur={commit}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "Enter" || event.key === ",") {
                event.preventDefault();
                commit();
              } else if (event.key === "Escape") {
                event.preventDefault();
                close();
              } else if (event.key === "Backspace" && draft === "" && tags.length > 0) {
                event.preventDefault();
                onRemoveTag(tags[tags.length - 1]);
              }
            }}
          />
        ) : (
          <button type="button" className={styles.tagAdd} onClick={open}>
            <Icon name="plus" size={12} />
            태그
          </button>
        )}
      </div>
    </div>
  );
}
