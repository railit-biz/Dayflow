import { useRef } from "react";
import { ConfirmActions } from "./ConfirmActions";
import { Button, Field, formatAmount } from "@/components/ui";
import { FREE_CATEGORIES } from "@/lib/ledger-automation";
import type { Txn, TxnType } from "@/types";
import { useCategoryForm } from "./useCategoryForm";
import { usePaymentCandidates } from "./usePaymentCandidates";
import styles from "./LedgerTools.module.css";

export function CategoryPanel() {
  const form = useCategoryForm();
  const { rows, busy, pro } = form;
  const heading = useRef<HTMLElement>(null);
  return (
    <div className={styles.panel}>
      <strong ref={heading} tabIndex={-1}>자동 분류 · {rows.length}{!pro && " / " + FREE_CATEGORIES}개</strong>
      <p className={styles.hint}>은행 내역을 가져올 때 상대방 이름이 일치하면 분류를 채워요. 상대방이 없는 일반 거래는 원래 거래명을 사용해요.</p>
      {rows.map(({ rule, stopped }) => (
        <div key={rule.id} className={styles.row}>
          <div className={styles.info}>
            <b>{rule.party} · {rule.kind === "in" ? "수입" : "지출"}</b>
            <span>{rule.category}{stopped && " · 무료 한도 초과로 중지됨"}</span>
          </div>
          <ConfirmActions name={`${rule.party} ${rule.kind === "in" ? "수입" : "지출"}`} label="삭제" busy={busy}
            confirm={<Button size="sm" disabled={busy} variant="danger" aria-label={`${rule.party} 삭제 확정`} onClick={async () => {
              if (await form.remove(rule.id)) heading.current?.focus();
            }}>삭제 확정</Button>} />
        </div>
      ))}
      <form className={styles.form} onSubmit={(event) => { event.preventDefault(); void form.submit(); }}>
        <Field label="입출금"><select value={form.kind} onChange={(e) => form.setKind(e.target.value as TxnType)}>
          <option value="out">지출</option><option value="in">수입</option></select></Field>
        <Field label="상대방 또는 거래명"><input maxLength={80} required value={form.party} placeholder="예: 동네마트"
          onChange={(e) => form.setParty(e.target.value)} /></Field>
        <Field label="적용할 분류"><select value={form.category} onChange={(e) => form.setCategory(e.target.value)}>
          {form.options.map((name) => <option key={name}>{name}</option>)}
        </select></Field>
        <Button type="submit" variant="primary" disabled={busy}>{form.exists ? "분류 변경" : "규칙 추가"}</Button>
      </form>
      {form.full && <p className={styles.hint}>Pro에서는 개수 제한 없이 등록할 수 있어요.</p>}
      {form.error && <p role="alert" className={styles.alert}>{form.error}</p>}
    </div>
  );
}

export function PaymentSuggestions({ rows }: { rows: readonly Txn[] }) {
  const { candidates, visible, status, statusLine, busy, full, pro, addSubscription, addRepeat } = usePaymentCandidates(rows);
  if (!visible) return null;
  return (
    <div className={styles.suggestions}>
      {status && <p ref={statusLine} tabIndex={-1} role="status">{status}</p>}
      {candidates.length > 0 && <details>
        <summary>정기결제 후보 {candidates.length}건</summary>
        <p className={styles.hint}>3개월 연속 비슷한 날짜에 같은 금액이 나갔어요. 구독은 결제 일정을 관리하고, 반복 거래는 지출을 자동 기록해요.</p>
        {candidates.map((item) => (
          <div key={item.label} className={styles.row}>
            <div className={styles.info}>
              <b>{item.label} · {formatAmount(item.amount)}</b>
              <span>매월 {item.day}일 예상 · 다음 {item.nextDate}</span>
              {pro && <span>{item.dates.join(" · ")} 결제 · 연간 예상 {formatAmount(item.amount * 12)}</span>}
            </div>
            <ConfirmActions name={item.label} label="등록 방법 선택" busy={busy} confirm={<>
              <Button size="sm" disabled={busy} onClick={() => void addSubscription(item)}>구독 등록</Button>
              <Button size="sm" disabled={busy || full} onClick={() => void addRepeat(item)}>{full ? "반복 한도 도달" : "반복 거래 등록"}</Button>
            </>} />
          </div>
        ))}
      </details>}
    </div>
  );
}
