import { useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { ConfirmActions } from "./ConfirmActions";
import { Button, Field, formatAmount } from "@/components/ui";
import { useLedgerRules } from "@/data/LedgerProvider";
import { useSubscriptions } from "@/data/subscriptions";
import { categoryKey, detectPayments, FREE_CATEGORIES, subscriptionCategory } from "@/lib/ledger-automation";
import { FREE_RULES, dueDate } from "@/lib/ledger-rules";
import { catsFor } from "@/lib/txn-parse";
import type { Txn, TxnType } from "@/types";
import styles from "./LedgerTools.module.css";

export function CategoryPanel() {
  const { categories: { rules, active, busy, change, error }, pro } = useLedgerRules();
  const [kind, setKind] = useState<TxnType>("out");
  const [party, setParty] = useState("");
  const [category, setCategory] = useState("식비");
  const heading = useRef<HTMLElement>(null);
  const existing = active.get(categoryKey(kind, party));
  return (
    <div className={styles.panel}>
      <strong ref={heading} tabIndex={-1}>자동 분류 · {rules.length}{!pro && " / " + FREE_CATEGORIES}개</strong>
      <p className={styles.hint}>은행 내역을 가져올 때 상대방 이름이 일치하면 분류를 채워요. 상대방이 없는 일반 거래는 원래 거래명을 사용해요.</p>
      {rules.map((rule) => (
        <div key={rule.id} className={styles.row}>
          <div className={styles.info}>
            <b>{rule.party} · {rule.kind === "in" ? "수입" : "지출"}</b>
            <span>{rule.category}{!active.has(categoryKey(rule.kind, rule.party)) && " · 무료 한도 초과로 중지됨"}</span>
          </div>
          <ConfirmActions name={`${rule.party} ${rule.kind === "in" ? "수입" : "지출"}`} label="삭제" busy={busy}
            confirm={<Button size="sm" disabled={busy} variant="danger" aria-label={`${rule.party} 삭제 확정`} onClick={async () => {
              if (await change({ remove: rule.id })) heading.current?.focus();
            }}>삭제 확정</Button>} />
        </div>
      ))}
      <form className={styles.form} onSubmit={async (e) => {
        e.preventDefault();
        if (await change({ kind, party, category })) setParty("");
      }}>
        <Field label="입출금"><select value={kind} onChange={(e) => {
          const type = e.target.value as TxnType;
          setKind(type); setCategory(catsFor(type)[0]);
        }}><option value="out">지출</option><option value="in">수입</option></select></Field>
        <Field label="상대방 또는 거래명"><input maxLength={80} required value={party} placeholder="예: 동네마트"
          onChange={(e) => setParty(e.target.value)} /></Field>
        <Field label="적용할 분류"><select value={category} onChange={(e) => setCategory(e.target.value)}>
          {catsFor(kind).map((name) => <option key={name}>{name}</option>)}
        </select></Field>
        <Button type="submit" variant="primary" disabled={busy}>{existing ? "분류 변경" : "규칙 추가"}</Button>
      </form>
      {!pro && rules.length >= FREE_CATEGORIES && <p className={styles.hint}>Pro에서는 개수 제한 없이 등록할 수 있어요.</p>}
      {error && <p role="alert" className={styles.alert}>{error}</p>}
    </div>
  );
}

export function PaymentSuggestions({ rows }: { rows: readonly Txn[] }) {
  const { rules, run, pro, today, busy, error } = useLedgerRules();
  const { all, upsert, isLoading, error: subError } = useSubscriptions();
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const statusLine = useRef<HTMLParagraphElement>(null);
  // 등록한 후보는 목록에서 사라지므로 결과 문구로 포커스를 옮긴다.
  const announce = (message: string) => {
    flushSync(() => setStatus(message));
    statusLine.current?.focus();
  };
  const suggestions = useMemo(() => detectPayments(rows, today, rules, all), [rows, today, rules, all]);
  const full = !pro && rules.filter((r) => r.kind !== "budget").length >= FREE_RULES;
  if (isLoading || error || subError || (!suggestions.length && !status)) return null;
  return (
    <div className={styles.suggestions}>
      {status && <p ref={statusLine} tabIndex={-1} role="status">{status}</p>}
      {!!suggestions.length && <details>
        <summary>정기결제 후보 {suggestions.length}건</summary>
        <p className={styles.hint}>3개월 연속 비슷한 날짜에 같은 금액이 나갔어요. 구독은 결제 일정을 관리하고, 반복 거래는 지출을 자동 기록해요.</p>
        {suggestions.map(({ label, amount, category, day, dates, nextMonth }) => {
          const subCategory = subscriptionCategory(label, category);
          return (
            <div key={label} className={styles.row}>
              <div className={styles.info}>
                <b>{label} · {formatAmount(amount)}</b>
                <span>매월 {day}일 예상 · 다음 {dueDate(nextMonth, day)}</span>
                {pro && <span>{dates.join(" · ")} 결제 · 연간 예상 {formatAmount(amount * 12)}</span>}
              </div>
              <ConfirmActions name={label} label="등록 방법 선택" busy={busy || saving} confirm={<>
                <Button size="sm" disabled={busy || saving} onClick={async () => {
                  setSaving(true);
                  try {
                    await upsert({ name: label, cat: subCategory, price: amount, cycle: "월", day, status: "active" });
                    announce(`${label} 구독을 ${subCategory} 분류로 등록했어요.`);
                  } catch { setStatus("구독 등록 결과를 확인하지 못했어요. 구독 목록을 확인해 주세요."); }
                  finally { setSaving(false); }
                }}>구독 등록</Button>
                <Button size="sm" disabled={busy || saving || full} onClick={async () => {
                  if (await run({ add: { kind: "out", category, label, amount, billing_day: day, next_month: nextMonth } })) {
                    announce(label + " 반복 거래를 등록했어요.");
                  }
                }}>{full ? "반복 한도 도달" : "반복 거래 등록"}</Button>
              </>} />
            </div>
          );
        })}
      </details>}
    </div>
  );
}
