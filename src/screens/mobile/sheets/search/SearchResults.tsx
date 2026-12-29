import { useId } from "react";
import { Icon } from "@/components/Icon";
import { Amount, Button, Card, EmptyState, Row, RowList } from "@/components/ui";
import type { SearchGroup, SearchPick, SearchRoute } from "./searchGroups";
import fields from "../fields.module.css";
import styles from "./SearchResults.module.css";

const SHORTCUTS: ReadonlyArray<{ route: SearchRoute; icon: string; label: string }> = [
  { route: "ledger", icon: "receipt", label: "거래 내역" },
  { route: "calendar", icon: "cal", label: "캘린더" },
  { route: "memo", icon: "note", label: "메모" },
  { route: "subs", icon: "repeat", label: "구독 관리" },
];

const count = (n: number) => `${n.toLocaleString("ko-KR")}개`;

export interface SearchResultsProps {
  /** 앞뒤 공백을 지우고 소문자로 바꾼 검색어. 비었으면 바로 가기를 보여 준다. */
  query: string;
  /** 결과가 없을 때 되돌려 보여 줄, 적은 그대로의 검색어 */
  keyword: string;
  groups: readonly SearchGroup[];
  onPick: (pick: SearchPick) => void;
  onMore: (label: string) => void;
}

export function SearchResults({ query, keyword, groups, onPick, onMore }: SearchResultsProps) {
  const total = groups.reduce((sum, group) => sum + group.total, 0);
  return (
    <>
      {/* 결과가 바뀔 때 읽히도록 처음부터 자리를 둔다 */}
      <div role="status">
        {query && (total > 0
          ? <p className={styles.count}>{count(total)} 찾았어요</p>
          : <EmptyState title={`"${keyword}" 결과가 없어요`} description="다른 낱말로 찾아보세요." />)}
      </div>
      {!query && <Shortcuts onPick={onPick} />}
      {groups.map((group) => (
        <ResultGroup key={group.label} group={group} query={query} onPick={onPick} onMore={onMore} />
      ))}
    </>
  );
}

function Shortcuts({ onPick }: Pick<SearchResultsProps, "onPick">) {
  const id = useId();
  return (
    <section aria-labelledby={id}>
      <div className={styles.head}>
        <h3 id={id} className={styles.title}>바로 가기</h3>
      </div>
      <div className={styles.shortcuts}>
        {SHORTCUTS.map(({ route, icon, label }) => (
          <button
            key={route}
            type="button"
            className={styles.shortcut}
            onClick={() => onPick({ kind: "route", route })}
          >
            <Tile icon={icon} />
            {label}
          </button>
        ))}
      </div>
    </section>
  );
}

function ResultGroup({
  group: { label, total, hits }, query, onPick, onMore,
}: { group: SearchGroup } & Omit<SearchResultsProps, "groups" | "keyword">) {
  const id = useId();
  const more = total > hits.length;
  return (
    <section aria-labelledby={id} className={styles.group}>
      <div className={styles.head}>
        <h3 id={id} className={styles.title}>{label}</h3>
        <span className={styles.shown}>{more ? `${count(total)} 중 ${count(hits.length)}` : count(total)}</span>
      </div>
      <Card padding="none" className={styles.card}>
        <RowList aria-labelledby={id}>
          {hits.map(({ key, icon, title, sub, amount, pick }) => (
            <li key={key}>
              <Row
                height={60}
                onClick={() => onPick(pick)}
                leading={<Tile icon={icon} />}
                title={<span className={`${fields.ellipsis} ${styles.hit}`}><Highlight text={title} query={query} /></span>}
                sub={sub ? <Highlight text={sub} query={query} /> : undefined}
                trailing={amount && <span className={styles.amount}><Amount value={amount.value} type={amount.type} /></span>}
              />
            </li>
          ))}
          {more && (
            <li className={styles.more}>
              <Button block variant="ghost" onClick={() => onMore(label)}>
                {label} 더 보기
                <Icon name="chevronDown" size={16} />
              </Button>
            </li>
          )}
        </RowList>
      </Card>
    </section>
  );
}

const Tile = ({ icon }: { icon: string }) => (
  <span className={styles.tile} aria-hidden="true">
    <Icon name={icon} size={18} />
  </span>
);

function Highlight({ text, query }: { text: string; query: string }) {
  const i = text.toLowerCase().indexOf(query);
  if (!query || i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark className={styles.mark}>{text.slice(i, i + query.length)}</mark>
      {text.slice(i + query.length)}
    </>
  );
}
