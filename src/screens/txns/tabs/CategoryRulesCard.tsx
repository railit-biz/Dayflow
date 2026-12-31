import type { Ref } from "react";
import { ConfirmActions } from "@/components/ConfirmActions";
import { Icon } from "@/components/Icon";
import { Badge, Button, Field, TextLink } from "@/components/ui";
import { FREE_CATEGORIES } from "@/lib/ledger-automation";
import type { TxnType } from "@/types";
import { LedgerErrorNotice } from "../LedgerNotices";
import { listState } from "../ledgerForm";
import { PRO_HREF } from "../txnTabs";
import type { CategoryForm } from "../useCategoryForm";
import { countLabel, ListPlaceholder, ManageCard } from "./ManageCard";
import styles from "./tabs.module.css";

interface CategoryRulesCardProps {
  form: CategoryForm;
  headingRef?: Ref<HTMLHeadingElement>;
  partyRef?: Ref<HTMLInputElement>;
  onSubmit: () => void;
  onRemove: (id: string) => void;
}

const KIND_LABEL: Record<TxnType, string> = { out: "지출", in: "수입" };

export function CategoryRulesCard({ form, headingRef, partyRef, onSubmit, onRemove }: CategoryRulesCardProps) {
  const { rows, busy, pro, error } = form;
  return (
    <ManageCard title="자동 분류" tight={rows.length > 0} headingRef={headingRef} count={countLabel(rows.length, pro ? null : FREE_CATEGORIES)}
      description="은행 내역을 가져올 때 상대방 이름이 일치하면 분류를 채워요. 상대방이 없는 일반 거래는 원래 거래명을 사용해요.">
      <ListPlaceholder state={listState(rows.length, busy, error)} loading="자동 분류를 불러오고 있어요…" empty="아직 자동 분류 규칙이 없어요." />
      {rows.length > 0 && <ul aria-label="자동 분류 규칙" className={styles.rules}>
        {rows.map(({ rule, stopped }) => (
          <li key={rule.id} className={styles.rule}>
            <span className={styles.lines}>
              <b>{rule.party}</b>
              <span className={styles.numbers}>{KIND_LABEL[rule.kind]}{stopped && " · 무료 한도 초과로 중지됨"}</span>
            </span>
            <span className={styles.arrow}><Icon name="arrowRight" size={16} /></span>
            <Badge>{rule.category}</Badge>
            <ConfirmActions name={`${rule.party} ${KIND_LABEL[rule.kind]} 규칙`} label="삭제" variant="ghost" busy={busy}
              confirm={<Button size="sm" variant="danger" disabled={busy} aria-label={`${rule.party} 삭제 확정`}
                onClick={() => onRemove(rule.id)}>삭제 확정</Button>} />
          </li>
        ))}
      </ul>}
      <form className={styles.inlineForm} onSubmit={(event) => { event.preventDefault(); onSubmit(); }}>
        <h3 className={styles.formTitle}>새 분류 규칙</h3>
        <LedgerErrorNotice error={error} busy={busy} />
        <Field label="입출금">
          <select value={form.kind} onChange={(event) => form.setKind(event.target.value as TxnType)}>
            <option value="out">지출</option>
            <option value="in">수입</option>
          </select>
        </Field>
        <Field label="상대방 또는 거래명">
          <input ref={partyRef} required maxLength={80} placeholder="예: 동네마트" value={form.party}
            onChange={(event) => form.setParty(event.target.value)} />
        </Field>
        <Field label="적용할 분류">
          <select value={form.category} onChange={(event) => form.setCategory(event.target.value)}>
            {form.options.map((name) => <option key={name}>{name}</option>)}
          </select>
        </Field>
        <Button type="submit" block disabled={busy}>{form.exists ? "분류 변경" : "규칙 추가"}</Button>
        {form.full && <p className={styles.description}>
          Pro에서는 개수 제한 없이 등록할 수 있어요. <TextLink href={PRO_HREF}>Pro 살펴보기</TextLink>
        </p>}
      </form>
    </ManageCard>
  );
}
