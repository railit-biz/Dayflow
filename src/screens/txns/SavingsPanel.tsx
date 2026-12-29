import { useRef } from "react";
import { ConfirmActions } from "./ConfirmActions";
import { Button, Field, formatAmount } from "@/components/ui";
import { FREE_GOALS } from "@/lib/savings";
import { useGoalForm } from "./useGoalForm";
import styles from "./LedgerTools.module.css";

export function SavingsPanel() {
  const form = useGoalForm();
  const { rows, busy, error, editing, values, set } = form;
  const heading = useRef<HTMLElement>(null);
  return (
    <div className={styles.panel}>
      <strong ref={heading} tabIndex={-1}>저축 목표 · {rows.length}개</strong>
      <p className={styles.hint}>현재까지 모은 금액을 직접 입력해요. 이번 달부터 목표일이 있는 달까지 남은 금액을 나눠 계산해요.</p>
      {error && <p role="alert" className={styles.alert}>{error} <Button size="sm" disabled={busy}
        onClick={() => void form.retry()}>다시 확인</Button></p>}
      {rows.map(({ goal, percent, remaining, monthly, state, stored }) => (
        <div className={styles.row} key={goal.id}>
          <div className={styles.info}>
            <b>{goal.name} · {percent}%</b>
            <progress aria-label={goal.name + " 달성률"} value={Math.min(goal.saved, goal.target)} max={goal.target} />
            <span>{formatAmount(goal.saved)} / {formatAmount(goal.target)} · {goal.deadline}까지</span>
            <span>{state === "done" ? "목표 달성!" : state === "overdue" ? "기한 지남 · " + formatAmount(remaining) + " 남음" :
              formatAmount(remaining) + " 남음 · 매월 " + formatAmount(monthly ?? 0) + " 필요"}</span>
            {stored && <span>무료 한도 초과로 보관 중</span>}
          </div>
          <ConfirmActions name={goal.name} label="삭제" variant="ghost" busy={busy} onOpen={form.reset}
            confirm={<Button size="sm" variant="danger" disabled={busy} aria-label={`${goal.name} 삭제 확정`} onClick={async () => {
              if (await form.remove(goal)) heading.current?.focus();
            }}>삭제 확정</Button>}>
            <Button size="sm" disabled={busy || stored} aria-label={`${goal.name} 목표 수정`}
              onClick={() => form.edit(goal)}>목표 수정</Button>
          </ConfirmActions>
        </div>
      ))}
      {form.full && !editing ? <p className={styles.hint}>무료 플랜은 목표 {FREE_GOALS}개, Pro는 개수 제한 없이 관리할 수 있어요.</p> :
        <form key={editing?.id ?? "new"} className={styles.form} onSubmit={(event) => { event.preventDefault(); void form.submit(); }}>
          <Field label="목표 이름"><input required maxLength={60} value={values.name} placeholder="예: 여행 경비"
            onChange={(e) => set("name", e.target.value)} /></Field>
          <Field label="목표 금액" trailing="원"><input required inputMode="numeric" pattern="[0-9]{1,12}" maxLength={12} value={values.target}
            onChange={(e) => set("target", e.target.value)} /></Field>
          <Field label="모은 금액" trailing="원"><input inputMode="numeric" pattern="[0-9]{1,12}" maxLength={12} value={values.saved} placeholder="0"
            onChange={(e) => set("saved", e.target.value)} /></Field>
          <Field label="목표일"><input required type="date" min={form.minDeadline} max="9999-12-31" value={values.deadline}
            onChange={(e) => set("deadline", e.target.value)} /></Field>
          {form.message && <span role="alert">{form.message}</span>}
          {editing && <Button disabled={busy} onClick={form.reset}>취소</Button>}
          <Button disabled={busy || !!error} type="submit" variant="primary">{editing ? "목표 저장" : "목표 추가"}</Button>
        </form>}
    </div>
  );
}
