import type { Ref } from "react";
import { ConfirmActions } from "@/components/ConfirmActions";
import { Amount, Button, formatAmount } from "@/components/ui";
import { dotDate } from "@/lib/day-label";
import { CANDIDATES_ID } from "../txnTabs";
import type { PaymentCandidate, PaymentCandidates } from "../usePaymentCandidates";
import { countLabel, ManageCard } from "./ManageCard";
import styles from "./tabs.module.css";

interface CandidateCardProps extends Pick<PaymentCandidates, "candidates" | "status" | "busy" | "pro" | "full"> {
  headingRef?: Ref<HTMLHeadingElement>;
  statusRef?: Ref<HTMLParagraphElement>;
  onSubscribe: (candidate: PaymentCandidate) => void;
  onRepeat: (candidate: PaymentCandidate) => void;
}

/** 후보가 하나도 없고 등록 결과도 없으면 부르는 쪽에서 그리지 않는다. */
export function CandidateCard({ candidates, status, busy, pro, full, headingRef, statusRef, onSubscribe, onRepeat }: CandidateCardProps) {
  const some = candidates.length > 0;
  return (
    <ManageCard title="정기결제 후보" tight headingId={CANDIDATES_ID} headingRef={headingRef}
      count={some ? countLabel(candidates.length, null, "건") : undefined}
      description={some && "3개월 연속 비슷한 날짜에 같은 금액이 나갔어요. 구독은 결제 일정을 관리하고, 반복 거래는 지출을 자동 기록해요."}>
      {status && <p ref={statusRef} tabIndex={-1} role="status" className={styles.status}>{status}</p>}
      {some && <ul aria-label="정기결제 후보 목록" className={styles.candidates}>
        {candidates.map((item) => (
          <li key={item.label} className={styles.candidate}>
            <span className={styles.lines}>
              <b>{item.label}</b>
              <span className={styles.numbers}>매월 {item.day}일 예상 · 다음 {dotDate(item.nextDate)}</span>
              {pro && <span className={styles.numbers}>
                {item.dates.map(dotDate).join(" · ")} 결제 · 연간 예상 {formatAmount(item.amount * 12)}
              </span>}
            </span>
            <Amount value={item.amount} />
            <div className={styles.candidateActions}>
              <ConfirmActions name={item.label} label="등록 방법 선택" busy={busy} confirm={<>
                <Button size="sm" disabled={busy} onClick={() => onSubscribe(item)}>구독 등록</Button>
                <Button size="sm" disabled={busy || full} onClick={() => onRepeat(item)}>{full ? "반복 한도 도달" : "반복 거래 등록"}</Button>
              </>} />
            </div>
          </li>
        ))}
      </ul>}
    </ManageCard>
  );
}
