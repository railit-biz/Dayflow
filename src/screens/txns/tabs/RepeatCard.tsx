import type { ReactNode } from "react";
import { useConfirmFocus } from "@/components/ConfirmActions";
import { Amount, Badge, Button, Table } from "@/components/ui";
import { dotDate } from "@/lib/day-label";
import { FREE_RULES, type RepeatRow } from "@/lib/ledger-rules";
import type { ListState } from "../ledgerForm";
import { countLabel, ListPlaceholder, ManageCard } from "./ManageCard";
import type { FormFocus } from "./useFormFocus";
import styles from "./tabs.module.css";

interface RepeatCardProps {
  rows: readonly RepeatRow[];
  state: ListState;
  pro: boolean;
  busy: boolean;
  editingId?: string;
  focus?: Pick<FormFocus, "heading" | "trigger">;
  onEdit: (id: string) => void;
  onRemove: (id: string) => void;
  /** 표 아래의 추가·수정 폼이나 한도 안내 */
  children?: ReactNode;
}

export function RepeatCard({ rows, state, pro, busy, editingId, focus, onEdit, onRemove, children }: RepeatCardProps) {
  return (
    <ManageCard title="반복 거래" tight={rows.length > 0} headingRef={focus?.heading} count={countLabel(rows.length, pro ? null : FREE_RULES)}
      description="대시보드에 접속할 때 지난 날짜까지 자동 기록해요. 해당 일이 없는 달은 말일로 맞춰요.">
      <ListPlaceholder state={state} loading="반복 거래를 불러오고 있어요…" empty="아직 반복 거래가 없어요. 월세나 월급처럼 매달 같은 거래를 등록해 보세요." />
      {rows.length > 0 && <Table caption="반복 거래" minWidth={640} edge="card" className={styles.repeats}>
        <thead>
          <tr>
            <th scope="col">거래명</th>
            <th scope="col">분류</th>
            <th scope="col">매월</th>
            <th scope="col">다음 기록</th>
            <th scope="col" data-align="end">금액</th>
            <th scope="col" data-align="end">관리</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <RepeatLine key={row.rule.id} row={row} busy={busy} editing={row.rule.id === editingId}
              trigger={focus?.trigger(row.rule.id)} onEdit={onEdit} onRemove={onRemove} />
          ))}
        </tbody>
      </Table>}
      {children}
    </ManageCard>
  );
}

interface RepeatLineProps extends Pick<RepeatCardProps, "busy" | "onEdit" | "onRemove"> {
  row: RepeatRow;
  editing: boolean;
  trigger?: (button: HTMLButtonElement | null) => void;
}

function RepeatLine({ row: { rule, nextDate, stopped }, busy, editing, trigger, onEdit, onRemove }: RepeatLineProps) {
  // 관리 칸이 좁아 삭제 확인은 바로 아래 줄에 편다.
  const confirm = useConfirmFocus(busy);
  return (
    <>
      <tr data-editing={editing || confirm.open || undefined} data-open={confirm.open || undefined}>
        <th scope="row">{rule.label}</th>
        <td>{rule.category}</td>
        <td>{rule.billing_day}일</td>
        <td>{stopped ? <Badge className={styles.stopped}>무료 한도 초과로 중지됨</Badge> : dotDate(nextDate)}</td>
        <td data-align="end"><Amount value={rule.amount} type={rule.kind === "in" ? "in" : "out"} /></td>
        <td data-align="end">
          <span className={styles.rowActions}>
            <Button ref={trigger} size="sm" disabled={busy || stopped || editing}
              aria-label={editing ? `${rule.label} 금액 수정 중` : `${rule.label} 금액 수정`}
              onClick={() => onEdit(rule.id)}>{editing ? "수정 중" : "금액 수정"}</Button>
            <Button ref={confirm.trigger} size="sm" variant="ghost" disabled={busy} aria-expanded={confirm.open}
              aria-label={`${rule.label} 삭제`} onClick={confirm.open ? confirm.dismiss : confirm.ask}>삭제</Button>
          </span>
        </td>
      </tr>
      {confirm.open && <tr data-editing>
        <td colSpan={6}>
          <div role="group" aria-label={`${rule.label} 삭제 확인`} className={styles.confirmLine}>
            <span>기존 거래는 그대로 남아요.</span>
            <Button ref={confirm.cancel} size="sm" variant="ghost" disabled={busy} onClick={confirm.dismiss}>취소</Button>
            <Button size="sm" variant="danger" disabled={busy} aria-label={`${rule.label} 삭제 확정`}
              onClick={() => onRemove(rule.id)}>삭제 확정</Button>
          </div>
        </td>
      </tr>}
    </>
  );
}
