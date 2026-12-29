import { Icon } from "@/components/Icon";
import { Chip } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import type { MemoFolderItem } from "./memoList";
import styles from "./MemoPage.module.css";

export interface MemoFoldersProps {
  folders: readonly MemoFolderItem[];
  folder: string;
  tags: readonly string[];
  search: string;
  onFolder: (id: string) => void;
  /** 태그는 검색어로 찾는다. 고른 태그를 다시 누르면 푼다. */
  onSearch: (search: string) => void;
}

/** 왼쪽 폴더와 태그. */
export function MemoFolders({ folders, folder, tags, search, onFolder, onSearch }: MemoFoldersProps) {
  return (
    <aside className={styles.folders} aria-label="폴더와 태그">
      <h2 className={styles.sideHeading}>폴더</h2>
      <ul className={styles.folderList}>
        {folders.map(({ id, label, icon, count }) => (
          <li key={id}>
            <button
              type="button"
              className={cx(styles.folderItem, folder === id && styles.on)}
              aria-pressed={folder === id}
              onClick={() => onFolder(id)}
            >
              <Icon name={icon} size={16} />
              <span className={styles.folderLabel}>{label}</span>
              <span className={styles.folderCount}>{count}</span>
            </button>
          </li>
        ))}
      </ul>
      <h2 className={cx(styles.sideHeading, styles.tagHeading)}>태그</h2>
      {tags.length === 0 ? (
        <p className={styles.tagEmpty}>아직 태그가 없어요</p>
      ) : (
        <div className={styles.tagCloud}>
          {tags.map((tag) => {
            const query = `#${tag}`;
            const selected = search === query;
            return (
              <Chip key={tag} size="sm" className={styles.tagChip} selected={selected} onClick={() => onSearch(selected ? "" : query)}>
                {query}
              </Chip>
            );
          })}
        </div>
      )}
    </aside>
  );
}
