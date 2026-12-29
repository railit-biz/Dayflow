import type { ReactNode } from "react";
import { Amount, Badge, Button } from "@/components/ui";
import { dotDate } from "@/lib/day-label";
import { FREE_RULES, type RepeatRow } from "@/lib/ledger-rules";
import type { ListState } from "@/screens/txns/ledgerForm";
import { countLabel } from "@/screens/txns/tabs/ManageCard";
import { DeleteActions } from "./DeleteActions";
import { Panel, PanelPlaceholder } from "./Panel";
import type { InlineForm } from "./useInlineForm";
import styles from "./panels.module.css";

interface RepeatListProps {
  rows: readonly RepeatRow[];
  state: ListState;
  pro: boolean;
  busy: boolean;
  editingId?: string;
  editForm?: ReactNode;
  focus?: Pick<InlineForm, "heading" | "trigger">;
  onEdit: (id: string) => void;
  onRemove: (id: string) => void;
  /** 목록 아래의 추가 버튼·폼이나 한도 안내 */
  children?: ReactNode;
}

export function RepeatList({ rows, state, pro, busy, editingId, editForm, focus, onEdit, onRemove, children }: RepeatListProps) {
  return (
    <Panel title="반복 거래" headingRef={focus?.heading} count={countLabel(rows.length, pro ? null : FREE_RULES)}
      description="대시보드에 접속할 때 지난 날짜까지 자동 기록해요. 해당 일이 없는 달은 말일로 맞춰요.">
      <PanelPlaceholder state={state} loading="반복 거래를 불러오고 있어요…" empty="아직 반복 거래가 없어요. 월세나 월급처럼 매달 같은 거래를 등록해 보세요." />
      {rows.length > 0 && <ul aria-label="반복 거래 목록" className={styles.list}>
        {rows.map(({ rule, nextDate, stopped }) => {
          const editing = rule.id === editingId;
          return (
            <li key={rule.id} className={styles.item} data-tight data-editing={editing || undefined}>
              <div className={styles.goalHead}>
                <span className={styles.lines}>
                  <b>{rule.label}</b>
                  <span className={styles.caption}>
                    {rule.category} · 매월 {rule.billing_day}일{!stopped && ` · 다음 기록 ${dotDate(nextDate)}`}
                  </span>
                  {stopped && <Badge>무료 한도 초과로 중지됨</Badge>}
                </span>
                <Amount value={rule.amount} type={rule.kind === "in" ? "in" : "out"} />
              </div>
              {editing ? editForm : (
                <DeleteActions name={`${rule.label} 반복`} busy={busy} note="기존 거래는 그대로 남아요." onRemove={() => onRemove(rule.id)}>
                  <Button ref={focus?.trigger(rule.id)} size="sm" disabled={busy || stopped} aria-label={`${rule.label} 금액 수정`}
                    onClick={() => onEdit(rule.id)}>금액 수정</Button>
                </DeleteActions>
              )}
            </li>
          );
        })}
      </ul>}
      {children}
    </Panel>
  );
}
