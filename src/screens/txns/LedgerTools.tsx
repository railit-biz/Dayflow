import { ConfirmActions } from "./ConfirmActions";
import { SavingsPanel } from "./SavingsPanel";
import { CategoryPanel, PaymentSuggestions } from "./LedgerAutomation";
import { useRef, useState } from "react";
import { Button, Field, formatAmount } from "@/components/ui";
import { useLedgerRules } from "@/data/LedgerProvider";
import { FREE_RULES, repeatRows, type BudgetRow } from "@/lib/ledger-rules";
import type { Txn, TxnType } from "@/types";
import { formatDigits } from "./ledgerForm";
import { useAnnualReport } from "./useAnnualReport";
import { useBudgetRows } from "./useBudgetRows";
import { useRuleForm } from "./useRuleForm";
import styles from "./LedgerTools.module.css";

// 모바일 거래 탭의 거래 관리 묶음. PC 는 tabs/* 가 같은 훅을 쓴다.

const panels = ["반복 거래", "분류별 예산", "자동 분류", "저축 목표", "연간 분석"] as const;
type Panel = typeof panels[number];

export function LedgerTools({ rows }: { rows: readonly Txn[] }) {
  const { today, pro } = useLedgerRules();
  const { budgets, over, busy, error, retry } = useBudgetRows(rows);
  const [panel, setPanel] = useState<Panel>();
  return (
    <section className={styles.tools} aria-label="거래 관리">
      <div className={styles.tabs}>
        {panels.map((name) => (
          <button type="button" key={name} aria-expanded={panel === name}
            onClick={() => setPanel(panel === name ? undefined : name)}>
            {name}{name === "연간 분석" && !pro && <small>Pro</small>}
          </button>
        ))}
      </div>
      {over.length > 0 && <p role="status" className={styles.alert}>
        이번 달 예산 초과 · {over.map((item) => item.category + " " + formatAmount(item.excess)).join(" · ")}
      </p>}
      {error && <div role="alert" className={styles.alert}>{error} <Button size="sm" disabled={busy} onClick={retry}>다시 확인</Button></div>}
      {panel === "연간 분석" && (pro ? <Annual rows={rows} today={today} /> :
        <p className={styles.note}>Pro에서는 한 해의 월별 수입·지출과 연간 수지를 비교할 수 있어요.</p>)}
      {panel === "자동 분류" && <CategoryPanel />}
      {panel === "저축 목표" && <SavingsPanel />}
      <PaymentSuggestions rows={rows} />
      {(panel === "분류별 예산" || panel === "반복 거래") &&
        <RulePanel rows={rows} key={panel} budgets={panel === "분류별 예산" ? budgets : undefined} />}
    </section>
  );
}

/** budgets 를 주면 분류별 예산, 없으면 반복 거래. */
function RulePanel({ rows, budgets }: { rows: readonly Txn[]; budgets?: readonly BudgetRow[] }) {
  const { rules } = useLedgerRules();
  const budget = budgets !== undefined;
  const form = useRuleForm(rows, budget);
  const { busy, pro, editing, invalid } = form;
  const heading = useRef<HTMLElement>(null);
  const items = budgets?.map(({ rule, stopped, spent, usage }) => ({ rule, stopped, detail: <>
    <progress aria-label={rule.category + " 예산 사용률"} value={Math.min(spent, rule.amount)} max={rule.amount} />
    <span>{formatAmount(spent)} 사용 · {usage.excess > 0 ? `${formatAmount(usage.excess)} 초과` : `${formatAmount(usage.remaining)} 남음`}</span>
  </> })) ?? repeatRows(rules, pro).map(({ rule, stopped, nextDate }) => ({ rule, stopped,
    detail: <span>{rule.category} · 매월 {rule.billing_day}일 · 다음 {nextDate}</span> }));
  return (
    <div className={styles.panel}>
      <strong ref={heading} tabIndex={-1}>{budget ? "분류별 예산" : "반복 거래"} · {form.count}{!pro && " / " + FREE_RULES}개</strong>
      <p className={styles.hint}>{budget ? "매달 같은 금액을 적용하고, 이번 달 지출이 넘으면 이곳에 알려드려요." :
        "대시보드에 접속할 때 지난 날짜까지 자동 기록해요. 해당 일이 없는 달은 말일로 맞춰요."}</p>
      {items.map(({ rule, stopped, detail }) => (
        <div key={rule.id} className={styles.row}>
          <div className={styles.info}>
            <b>{rule.label} · {formatAmount(rule.amount, { type: budget ? undefined : rule.kind === "in" ? "in" : "out" })}</b>
            {stopped ? <span>무료 한도 초과로 중지됨</span> : detail}
          </div>
          <ConfirmActions name={rule.label} label="삭제" variant="ghost" busy={busy} note="기존 거래는 그대로 남아요."
            confirm={<Button size="sm" variant="danger" disabled={busy} aria-label={`${rule.label} 삭제 확정`} onClick={async () => {
              if (await form.remove(rule.id)) heading.current?.focus();
            }}>삭제 확정</Button>}>
            <Button size="sm" disabled={busy || stopped} aria-label={`${rule.label} 금액 수정`}
              onClick={() => form.edit(rule.id)}>금액 수정</Button>
          </ConfirmActions>
        </div>
      ))}
      {form.full && !editing ? <p className={styles.hint}>무료 한도에 도달했어요. Pro에서는 개수 제한 없이 등록할 수 있어요.</p> :
        <form className={styles.form} onSubmit={(event) => { event.preventDefault(); void form.submit(); }}>
          {!editing && !budget && <>
            <Field label="입출금"><select value={form.type} onChange={(e) => form.setType(e.target.value as TxnType)}>
              <option value="out">지출</option><option value="in">수입</option></select></Field>
            <Field label="거래명"><input maxLength={80} placeholder="예: 월세" value={form.label} onChange={(e) => form.setLabel(e.target.value)} /></Field>
            <Field label="매월 기록일"><select value={form.day} onChange={(e) => form.setDay(Number(e.target.value))}>
              {Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}일</option>)}
            </select></Field>
          </>}
          {!editing && <Field label="거래 분류"><select value={form.category} onChange={(e) => form.setCategory(e.target.value)}>
            {form.categories.map((cat) => <option key={cat}>{cat}</option>)}
          </select></Field>}
          <Field label={editing ? editing.label + " 새 금액" : "금액"} trailing="원">
            <input inputMode="numeric" placeholder="0" value={formatDigits(form.amount)}
              onChange={(e) => form.setAmount(e.target.value)} />
          </Field>
          {!editing && !budget && <span className={styles.hint}>첫 기록 {form.firstDate}</span>}
          {invalid && <span role="alert" className={styles.alert}>{invalid.message}</span>}
          {editing && <Button disabled={busy} onClick={form.reset}>취소</Button>}
          <Button type="submit" disabled={busy} variant="primary">{editing ? "금액 저장" : budget ? "예산 추가" : "반복 등록"}</Button>
        </form>}
    </div>
  );
}

function Annual({ rows, today }: { rows: readonly Txn[]; today: string }) {
  const { report, onPrevious, onNext } = useAnnualReport(rows, today);
  return (
    <div className={styles.panel}>
      <div className={styles.row}>
        <Button size="sm" disabled={!report.canPrevious} onClick={onPrevious}>이전 해</Button>
        <strong>{report.year}년 수지 {formatAmount(report.net)}</strong>
        <Button size="sm" disabled={!report.canNext} onClick={onNext}>다음 해</Button>
      </div>
      <p className={styles.hint}>수입 {formatAmount(report.income)} · 지출 {formatAmount(report.expense)}</p>
      <table className={styles.table} aria-label="월별 수입과 지출">
        <thead><tr><th scope="col">월</th><th scope="col">수입</th><th scope="col">지출</th></tr></thead>
        <tbody>{report.months.map((m) => <tr key={m.month}>
          <th scope="row">{m.month}월</th><td>{formatAmount(m.income)}</td>
          <td>{formatAmount(m.expense)}<progress aria-label={m.month + "월 지출"} max={report.maxExpense} value={m.expense} /></td>
        </tr>)}</tbody>
      </table>
    </div>
  );
}
