import type { CSSProperties } from "react";
import { Amount, Badge, Card, KeyValueList } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import accessibility from "@/components/ui/visuallyHidden.module.css";
import { formatWon } from "@/lib/format";
import { dueLabel, weekTotal, type BillingDay, type SubRow, type SubsSummary } from "./subsModel";
import styles from "./SubsOverview.module.css";

/** 하루 칸에 이름을 보여 줄 구독 수 */
const MAX_DAY_ITEMS = 2;

export interface SubsOverviewProps {
  summary: SubsSummary;
  /** 가장 먼저 결제될 구독 */
  next?: SubRow & { due: number };
  week: readonly BillingDay[];
}

/** 다음 결제와 앞으로 7일, 매달 나가는 돈 */
export function SubsOverview({ summary, next, week }: SubsOverviewProps) {
  return (
    <div className={styles.cards}>
      <Card as="section" aria-labelledby="subs-next" className={styles.next}>
        <NextPayment next={next} hasActive={summary.activeCount > 0} total={weekTotal(week)} />
        <div className={styles.weekScroll}>
          <ol className={styles.week} aria-label="앞으로 7일 결제">
            {week.map((day) => <WeekDay key={day.key} day={day} />)}
          </ol>
        </div>
      </Card>
      <MonthlySum summary={summary} />
    </div>
  );
}

function NextPayment({ next, hasActive, total }: {
  next?: SubRow & { due: number };
  hasActive: boolean;
  total: number;
}) {
  return (
    <div className={styles.nextHead}>
      <div className={styles.nextMain}>
        <h2 id="subs-next" className={styles.label}>다음 결제</h2>
        {next ? (
          <p className={styles.nextLine}>
            <b className={styles.nextName}>{next.sub.name}</b>{" "}
            <Badge tone="highlight">{dueLabel(next.due)}</Badge>{" "}
            <Amount value={next.sub.price} size="lg" />
          </p>
        ) : (
          <p className={styles.nextNone}>
            {hasActive ? "결제일을 적은 구독이 없어요" : "사용 중인 구독이 없어요"}
          </p>
        )}
      </div>
      <p className={styles.weekSum}>
        {total > 0
          ? <>앞으로 7일 <Amount value={total} /> 결제 예정</>
          : "앞으로 7일은 결제가 없어요"}
      </p>
    </div>
  );
}

function WeekDay({ day: { label, day, today, items } }: { day: BillingDay }) {
  const rest = items.slice(MAX_DAY_ITEMS);
  return (
    <li className={cx(styles.day, items.length > 0 && styles.billing, today && styles.today)}>
      <span className={styles.dayName}>
        {label} <b>{day}</b>
      </span>
      {items.length > 0 && (
        <div className={styles.dayItems}>
          {items.slice(0, MAX_DAY_ITEMS).map((sub) => (
            <div key={sub.id}>
              <span className={styles.itemName}>{sub.name}</span>{" "}
              <Amount value={sub.price} className={styles.itemPrice} />
            </div>
          ))}
          {rest.length > 0 && (
            <div className={styles.more}>
              외 {rest.length}건
              <span className={accessibility.visuallyHidden}>: {rest.map((sub) => sub.name).join(", ")}</span>
            </div>
          )}
        </div>
      )}
    </li>
  );
}

function MonthlySum({ summary: { perMonth, perYear, monthly, yearly } }: { summary: SubsSummary }) {
  const items = [
    ...(monthly.count > 0 ? [{ label: `매월 결제 ${monthly.count}건`, value: <Amount value={monthly.total} /> }] : []),
    ...(yearly.count > 0 ? [{ label: `매년 결제 ${yearly.count}건을 한 달로`, value: <Amount value={yearly.total} /> }] : []),
    { label: "1년이면", value: <Amount value={perYear} /> },
  ];
  // 금액이 길면 카드 폭에 맞춰 글자를 줄인다. 폭은 글자 수로만 어림할 수 있다.
  const length = { "--chars": formatWon(perMonth).length } as CSSProperties;
  return (
    <Card as="section" aria-labelledby="subs-sum" className={styles.sum}>
      <div className={styles.total}>
        <h2 id="subs-sum" className={styles.label}>매달 나가는 돈 · 월 환산</h2>
        <p className={styles.totalLine}>
          <Amount value={perMonth} size="hero" className={styles.totalValue} style={length} />
        </p>
      </div>
      <KeyValueList className={styles.sums} items={items} />
    </Card>
  );
}
