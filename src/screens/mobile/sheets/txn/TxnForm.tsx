"use client";
import { useEffect } from "react";
import { useTxnForm } from "@/hooks/useTxnForm";
import { useChanged } from "@/screens/mobile/sheets/useSheetAction";
import type { TxnDraft } from "@/types";
import { TxnFields } from "./TxnFields";

export interface TxnFormProps {
  /** <form id> — 하단 저장 버튼의 form 속성과 맞춘다 */
  id: string;
  /** 처음 값. 수정이면 기존 거래, 새 기록이면 빠른 기록에서 넘어온 값 */
  initial: TxnDraft;
  /** 기존 거래라면 id를 포함해 반환한다. */
  onSubmit: (draft: TxnDraft) => void;
  /** 처음 값에서 달라졌는지 알린다. 닫기 전 확인에 쓴다. */
  onChangedChange?: (changed: boolean) => void;
}

export function TxnForm({ id, initial, onSubmit, onChangedChange }: TxnFormProps) {
  const { numeric: _numeric, ...form } = useTxnForm(initial, onSubmit);
  const changed = useChanged([
    form.type, form.amount, form.cat, form.label, form.counterparty, form.note, form.date, form.time,
  ]);
  useEffect(() => onChangedChange?.(changed), [changed, onChangedChange]);

  return <TxnFields id={id} {...form} />;
}
