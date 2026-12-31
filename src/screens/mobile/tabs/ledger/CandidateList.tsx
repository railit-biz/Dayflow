import type { Ref } from "react";
import { useConfirmFocus } from "@/components/ConfirmActions";
import { Amount, Button, formatAmount } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { dotDate } from "@/lib/day-label";
import { countLabel } from "@/screens/txns/tabs/ManageCard";
import { CANDIDATES_ID } from "@/screens/txns/txnTabs";
import type { PaymentCandidate, PaymentCandidates } from "@/screens/txns/usePaymentCandidates";
import { Panel } from "./Panel";
import styles from "./panels.module.css";

interface CandidateListProps extends Pick<PaymentCandidates, "candidates" | "status" | "busy" | "pro" | "full"> {
  headingRef?: Ref<HTMLHeadingElement>;
  statusRef?: Ref<HTMLParagraphElement>;
  onSubscribe: (candidate: PaymentCandidate) => void;
  onRepeat: (candidate: PaymentCandidate) => void;
}

/** 후보가 하나도 없고 등록 결과도 없으면 부르는 쪽에서 그리지 않는다. */
export function CandidateList({ candidates, status, headingRef, statusRef, ...item }: CandidateListProps) {
  const some = candidates.length > 0;
  return (
    <Panel title="정기결제 후보" headingId={CANDIDATES_ID} headingRef={headingRef}
      count={some ? countLabel(candidates.length, null, "건") : undefined}
      description={some && "3개월 연속 비슷한 날짜에 같은 금액이 나갔어요. 구독은 결제 일정을 관리하고, 반복 거래는 지출을 자동 기록해요."}>
      {status && <p ref={statusRef} tabIndex={-1} role="status" className={styles.status}>{status}</p>}
      {some && <ul aria-label="정기결제 후보 목록" className={styles.list}>
        {candidates.map((candidate) => <Candidate key={candidate.label} candidate={candidate} {...item} />)}
      </ul>}
    </Panel>
  );
}

interface CandidateProps extends Pick<CandidateListProps, "busy" | "pro" | "full" | "onSubscribe" | "onRepeat"> {
  candidate: PaymentCandidate;
}

function Candidate({ candidate, busy, pro, full, onSubscribe, onRepeat }: CandidateProps) {
  const { label, amount, day, dates } = candidate;
  const confirm = useConfirmFocus(busy);
  return (
    <li className={styles.compact} data-editing={confirm.open || undefined}>
      <div className={cx(styles.line, styles.candidateLine)}>
        <span className={styles.lines}>
          <b>{label}</b>
          <span className={styles.caption}>매월 {day}일 예상</span>
        </span>
        <Amount value={amount} />
        <Button ref={confirm.trigger} size="sm" className={styles.touch} disabled={busy} aria-expanded={confirm.open}
          aria-label={`${label} 등록 방법 선택`} onClick={confirm.open ? confirm.dismiss : confirm.ask}>등록</Button>
      </div>
      {pro && <p className={styles.caption}>{dates.map(dotDate).join(" · ")} 결제 · 연간 예상 {formatAmount(amount * 12)}</p>}
      {confirm.open && <div role="group" aria-label={`${label} 등록 방법`} className={styles.methods}>
        <Button ref={confirm.cancel} variant="ghost" disabled={busy} onClick={confirm.dismiss}>취소</Button>
        <Button disabled={busy} onClick={() => onSubscribe(candidate)}>구독 등록</Button>
        <Button disabled={busy || full} onClick={() => onRepeat(candidate)}>{full ? "반복 한도 도달" : "반복 거래 등록"}</Button>
      </div>}
    </li>
  );
}
