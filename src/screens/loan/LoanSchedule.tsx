import { Button, Card, EmptyState, formatAmount, Table } from "@/components/ui";
import type { LoanResult } from "./loanText";
import styles from "./LoanSearch.module.css";

/** 표에 처음 보여 줄 회차 수 */
export const PREVIEW_ROWS = 8;

/** 좁은 표에서는 ₩ 를 숨기고 설명에 단위를 적는다. */
function Won({ value }: { value: number }) {
  const text = formatAmount(value);
  return <><span className={styles.symbol}>{text.slice(0, 1)}</span>{text.slice(1)}</>;
}

export interface LoanScheduleProps {
  schedule: LoanResult["schedule"];
  showAll: boolean;
  onToggle: () => void;
}

export function LoanSchedule({ schedule, showAll, onToggle }: LoanScheduleProps) {
  const rows = showAll ? schedule : schedule.slice(0, PREVIEW_ROWS);
  return (
    <Card as="section" aria-label="월별 상환 일정" padding="none" className={styles.schedule}>
      <div className={styles.scheduleHead}>
        <div className={styles.scheduleTitle}>
          <h2>월별 상환 일정</h2>
          <p>
            금액은 원 단위로 반올림했고, 남은 끝전은 마지막 회차에서 정리해요.
            <span className={styles.unit}> (단위: 원)</span>
          </p>
        </div>
        {schedule.length > PREVIEW_ROWS && (
          <Button size="sm" className={styles.more} onClick={onToggle} aria-expanded={showAll}>
            {showAll ? `처음 ${PREVIEW_ROWS}개월만 보기` : `총 ${schedule.length}개월 모두 보기`}
          </Button>
        )}
      </div>

      {schedule.length === 0 ? (
        <EmptyState compact role="status" title="대출 금액과 기간을 입력하면 회차별 일정이 보여요." />
      ) : (
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- 큰 금액으로 표가 넘칠 때 키보드로 가로 스크롤한다.
        <div className={styles.region} role="region" aria-label="회차별 납입 내역" tabIndex={0}>
          <Table caption="회차별 납입 내역" compact edge="card" className={styles.table}>
            <colgroup>
              <col className={styles.colNo} />
              <col className={styles.colPay} />
              <col className={styles.colPrincipal} />
              <col className={styles.colInterest} />
              <col className={styles.colBalance} />
            </colgroup>
            <thead>
              <tr>
                <th scope="col">회차</th>
                <th scope="col" data-align="end">납입금</th>
                <th scope="col" data-align="end">원금</th>
                <th scope="col" data-align="end">이자</th>
                <th scope="col" data-align="end">잔액</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.no}>
                  <th scope="row" className={styles.quiet}>{row.no}회</th>
                  <td data-align="end"><Won value={row.pay} /></td>
                  <td data-align="end" className={styles.plain}><Won value={row.principalPart} /></td>
                  <td data-align="end" className={styles.plain}><Won value={row.interest} /></td>
                  <td data-align="end" className={`${styles.plain} ${styles.quiet}`}><Won value={row.balance} /></td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      )}
    </Card>
  );
}
