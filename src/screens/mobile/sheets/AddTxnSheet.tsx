"use client";
import { useEffect, useId, useRef } from "react";
import { Icon } from "@/components/Icon";
import { Button } from "@/components/ui";
import { Sheet } from "@/screens/mobile/sheets/Sheet";
import { SheetFormActions } from "@/screens/mobile/sheets/SheetFormActions";
import type { TxnType } from "@/types";
import { QuickTxnFields } from "./txn/QuickTxnFields";
import { TxnForm } from "./txn/TxnForm";
import { useAddTxn } from "./txn/useAddTxn";
import f from "./forms.module.css";

// ＋ 버튼의 빠른 기록 시트. 한 줄로 적거나, 해석한 값을 "자세히 입력"으로 넘겨 이어서 고친다.

const FOCUS_DELAY_MS = 280; // 시트 진입 트랜지션이 끝난 뒤 입력칸에 포커스

export interface AddTxnSheetProps {
  open: boolean;
  onClose: () => void;
  /** 처음 고를 유형 (홈 예산 카드의 "수입 기록하기" 는 in) */
  initialType?: TxnType;
}

export function AddTxnSheet({ open, onClose, initialType = "out" }: AddTxnSheetProps) {
  const formId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const form = useAddTxn(initialType, onClose);
  const { mode, action, parsed } = form;
  const saving = action.busy;

  useEffect(() => {
    if (!open || mode !== "quick") return undefined;
    const t = window.setTimeout(
      () => inputRef.current?.focus({ preventScroll: true }),
      FOCUS_DELAY_MS,
    );
    return () => window.clearTimeout(t);
  }, [open, mode]);

  if (mode === "detailed") {
    return (
      <Sheet
        open={open}
        onClose={action.close}
        title="자세히 입력"
        description="날짜·시간·메모까지 적을 수 있어요"
        error={form.error}
        footer={
          <SheetFormActions
            formId={formId}
            action={action}
            submitLabel="저장하기"
            leading={
              <Button size="lg" disabled={saving} onClick={form.leaveDetailed}>
                <Icon name="chevronLeft" size={16} />
                빠른 기록
              </Button>
            }
          />
        }
      >
        <TxnForm
          id={formId}
          initial={form.detailInitial}
          onSubmit={(d) => void form.save(d)}
          onChangedChange={form.setDetailedChanged}
        />
      </Sheet>
    );
  }

  return (
    <Sheet
      open={open}
      onClose={action.close}
      title="빠른 기록"
      description="한 줄로 적으면 날짜와 금액, 분류를 알아서 채워요"
      error={parsed?.dateError || form.error}
      footer={
        <>
          <Button size="lg" disabled={saving} onClick={form.openDetailed}>
            자세히 입력
          </Button>
          <Button
            variant="primary"
            size="lg"
            className={f.grow}
            disabled={!parsed || !!parsed.dateError || saving}
            onClick={form.saveQuick}
          >
            {saving ? "저장 중…" : "저장하기"}
          </Button>
        </>
      }
    >
      <QuickTxnFields
        type={form.type}
        onTypeChange={form.changeType}
        text={form.text}
        onTextChange={form.changeText}
        parsed={parsed}
        cats={form.cats}
        onCat={form.fixCat}
        onDate={form.fixDate}
        frequent={form.frequent}
        onPick={(record) => {
          form.pick(record);
          inputRef.current?.focus({ preventScroll: true });
        }}
        saving={saving}
        onSubmit={form.saveQuick}
        inputRef={inputRef}
      />
    </Sheet>
  );
}
