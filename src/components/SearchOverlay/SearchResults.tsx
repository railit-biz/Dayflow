import { useId } from "react";
import { EmptyState, TextLink } from "@/components/ui";
import type { SearchEntry, SearchGroup } from "./searchEntries";
import { SearchRow } from "./SearchFrame";
import styles from "./SearchOverlay.module.css";

export interface SearchResultsProps {
  groups: readonly SearchGroup[];
  /** 고른 줄이 전체 결과에서 몇 번째인지 */
  cursor: number;
  onPick: (entry: SearchEntry) => void;
  onHover: (index: number) => void;
  onMore: (group: SearchGroup) => void;
}

/** 분류별 결과. 하나도 없으면 빈 상태를 보여 준다. */
export function SearchResults({ groups, cursor, onPick, onHover, onMore }: SearchResultsProps) {
  const baseId = useId();
  if (groups.length === 0) {
    return <EmptyState compact title="검색 결과가 없어요" description="다른 키워드로 시도해보세요" />;
  }
  return groups.map((group) => {
    const headingId = `${baseId}-${group.type}`;
    return (
      <section key={group.type} className={styles.group} aria-labelledby={headingId}>
        <div className={styles.groupHead}>
          <h2 id={headingId}>{group.heading}</h2>
          {group.moreLabel && <TextLink onClick={() => onMore(group)}>{group.moreLabel}</TextLink>}
        </div>
        <ul>
          {group.hits.map((entry, index) => (
            <li key={index}>
              <SearchRow
                icon={entry.icon}
                title={entry.label}
                sub={entry.sub}
                value={entry.value}
                valueTone={entry.valueTone}
                active={group.start + index === cursor}
                onPick={() => onPick(entry)}
                onHover={() => onHover(group.start + index)}
              />
            </li>
          ))}
        </ul>
      </section>
    );
  });
}
