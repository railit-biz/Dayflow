import { Icon } from "@/components/Icon";
import { Button, formatAmount, Notice, TextLink } from "@/components/ui";
import type { OverBudget } from "@/lib/ledger-rules";
import { CANDIDATES_ID, txnTabHref } from "./txnTabs";
import styles from "./LedgerNotices.module.css";

/** 이번 달 예산을 넘긴 분류. 예산 탭 밖에서는 linked 로 예산 탭에 잇는다. */
export function OverBudgetNotice({ over, linked = false }: { over: readonly OverBudget[]; linked?: boolean }) {
  if (!over.length) return null;
  return (
    <Notice tone="alert" role="status" icon={<Icon name="alert" />}
      action={linked && <TextLink href={txnTabHref("budget")}>예산 보기</TextLink>}>
      이번 달 예산 초과 · <b className={styles.strong}>
        {over.map((item) => `${item.category} ${formatAmount(item.excess)}`).join(" · ")}
      </b>
    </Notice>
  );
}

export function LedgerErrorNotice({ error, busy, onRetry }: { error: string; busy: boolean; onRetry?: () => void }) {
  if (!error) return null;
  return (
    <Notice tone="alert" role="alert" icon={<Icon name="alert" />}
      action={onRetry && <Button size="sm" disabled={busy} onClick={onRetry}>다시 확인</Button>}>
      {error}
    </Notice>
  );
}

export function PaymentNotice({ count }: { count: number }) {
  if (!count) return null;
  return (
    <Notice icon={<Icon name="repeat" />}
      action={<TextLink href={`${txnTabHref("auto")}#${CANDIDATES_ID}`} aria-label="정기결제 후보 확인하기">확인하기</TextLink>}>
      <span className={styles.lines}>
        <b className={styles.strong}>정기결제로 보이는 거래가 {count}건 있어요</b>
        <span className={styles.sub}>3개월 연속 비슷한 날짜에 같은 금액이 나갔어요.</span>
      </span>
    </Notice>
  );
}
