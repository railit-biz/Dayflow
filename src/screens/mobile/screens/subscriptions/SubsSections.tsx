import { Amount, Badge, Card, Row, RowList } from "@/components/ui";
import { formatBillingRule, subscriptionInitial } from "@/data/subscriptions";
import { ChipFilter } from "@/screens/mobile/shared/ChipRow";
import type { Subscription } from "@/types";
import { ALL, categoryLabel, daysAwayLabel, type SubsView } from "./subsView";
import styles from "../Subscriptions.module.css";

/** 매달 나가는 돈과 금액이 큰 분류. 분류가 하나면 합계와 같은 금액이라 나누지 않는다. */
export function SubsTotal({ total, activeCount, topCategories }: Pick<SubsView, "total" | "activeCount" | "topCategories">) {
  return (
    <Card as="section" padding="none" className={styles.total} aria-labelledby="m-subs-total">
      <h2 id="m-subs-total" className={styles.totalLabel}>매달 나가는 돈 · 월 환산</h2>
      <p className={styles.totalValue}>
        <Amount value={total} size="2xl" className={styles.totalAmount} />
        <span>사용 중 {activeCount}개</span>
      </p>
      {topCategories.length > 1 && (
        <dl className={styles.categories}>
          {topCategories.map(([category, amount]) => (
            <div key={category}>
              <dt>{categoryLabel(category)}</dt>
              <dd><Amount value={amount} /></dd>
            </div>
          ))}
        </dl>
      )}
    </Card>
  );
}

interface SubsListProps {
  onEdit: (sub: Subscription) => void;
}

export function SubsUpcoming({ upcoming, onEdit }: Pick<SubsView, "upcoming"> & SubsListProps) {
  if (upcoming.length === 0) return null;
  return (
    <section aria-labelledby="m-subs-upcoming">
      <h2 id="m-subs-upcoming" className={styles.sectionTitle}>다가오는 결제</h2>
      <Card padding="none" className={styles.list}>
        <RowList>
          {upcoming.map(({ sub, daysAway }) => (
            <li key={sub.id}>
              <Row
                height={60}
                onClick={() => onEdit(sub)}
                leading={
                  <span className={styles.when}>
                    <Badge tone={daysAway === 0 ? "highlight" : "neutral"}>{daysAwayLabel(daysAway)}</Badge>
                  </span>
                }
                title={<b className={styles.name}>{sub.name}</b>}
                sub={formatBillingRule(sub)}
                trailing={<Amount value={sub.price} className={styles.price} />}
              />
            </li>
          ))}
        </RowList>
      </Card>
    </section>
  );
}

export function SubsAll({
  filters, filter, visible, onFilter, onEdit,
}: Pick<SubsView, "filters" | "filter" | "visible"> & SubsListProps & { onFilter: (id: string) => void }) {
  return (
    <section aria-labelledby="m-subs-all">
      <h2 id="m-subs-all" className={styles.sectionTitle}>전체 구독</h2>
      {filters.length > 2 && (
        <div className={styles.filters}>
          <ChipFilter
            aria-label="분류"
            options={filters.map((id) => ({ value: id, label: id === ALL ? "전체" : categoryLabel(id) }))}
            value={filter}
            onChange={onFilter}
          />
        </div>
      )}
      <Card padding="none" className={styles.list}>
        <RowList>
          {visible.map((sub) => {
            const paused = sub.status === "paused";
            return (
              <li key={sub.id}>
                <Row
                  height={60}
                  className={paused ? styles.paused : undefined}
                  onClick={() => onEdit(sub)}
                  leading={<span className={styles.initial} aria-hidden="true">{subscriptionInitial(sub)}</span>}
                  title={<b className={styles.name}>{sub.name}</b>}
                  sub={<span className={styles.rule}>{categoryLabel(sub.cat)} · {formatBillingRule(sub)}</span>}
                  trailing={
                    <span className={styles.end}>
                      <Amount value={sub.price} className={styles.price} />
                      {paused && <Badge>일시정지</Badge>}
                    </span>
                  }
                />
              </li>
            );
          })}
        </RowList>
      </Card>
    </section>
  );
}
