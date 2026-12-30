"use client";
import { useQuickTxn } from "@/hooks/useQuickTxn";
import { useEffect, useId, useRef, useState } from "react";
import { TxnTypeSelector } from "@/components/TxnTypeSelector";
import { Icon } from "@/components/Icon";
import { Amount, Badge, Button, Chip, Field } from "@/components/ui";
import { useTransactions } from "@/data/transactions";
import {
  catsWith,
  quickToDraft,
  txnAmountError,
  type FrequentRecord,
} from "@/lib/txn-parse";
import { SAVE_FAILED, useSheetAction } from "@/screens/mobile/sheets/useSheetAction";
import { Sheet } from "@/screens/mobile/sheets/Sheet";
import { TxnForm } from "@/screens/mobile/sheets/TxnForm";
import type { TxnDraft, TxnType } from "@/types";
import f from "./forms.module.css";
import styles from "./AddTxnSheet.module.css";

// ＋ 버튼의 빠른 기록 시트 (명세 §5.6).
// 유형 세그먼트 → 한 줄 입력 → 해석 결과(금액 + 누르면 고치는 분류·날짜) → 자주 쓰는 기록 → 자세히 입력 / 저장.
// 저장은 useTransactions().upsert — PC TxnModal 과 같은 Txn 모양.

const FOCUS_DELAY_MS = 280; // 시트 진입 트랜지션이 끝난 뒤 입력칸에 포커스

export interface AddTxnSheetProps {
  open: boolean;
  onClose: () => void;
  /** 처음 고를 유형 (홈 예산 카드의 "수입 기록하기" 는 in) */
  initialType?: TxnType;
}

export function AddTxnSheet({ open, onClose, initialType = "out" }: AddTxnSheetProps) {
  const { all, upsert } = useTransactions();
  const formId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<"quick" | "detailed">("quick");
  const [type, setType] = useState<TxnType>(initialType);
  const { text, parsed, frequent, edit, pick, fixCat, fixDate, readCat } = useQuickTxn(all, type);
  const [editing, setEditing] = useState<"cat" | "date" | null>(null);
  const catButtonRef = useRef<HTMLButtonElement>(null);
  const [detailInitial, setDetailInitial] = useState<TxnDraft>({});
  const [detailedChanged, setDetailedChanged] = useState(false);
  const [error, setError] = useState("");
  const action = useSheetAction(
    onClose,
    (detailedChanged || !!text.trim()) && "저장하지 않은 거래 기록을 지울까요?",
  );
  const saving = action.busy;

  useEffect(() => {
    if (!open || mode !== "quick") return undefined;
    const t = window.setTimeout(
      () => inputRef.current?.focus({ preventScroll: true }),
      FOCUS_DELAY_MS,
    );
    return () => window.clearTimeout(t);
  }, [open, mode]);

  const save = (draft: TxnDraft) => {
    setError("");
    return action.run(
      () => upsert(draft),
      draft.type === "in" ? "수입을 기록했어요" : "지출을 기록했어요",
      SAVE_FAILED,
    );
  };

  const saveQuick = () => {
    if (!parsed || parsed.dateError) return;
    if (txnAmountError(parsed.amount)) {
      setError(txnAmountError(parsed.amount));
      return;
    }
    void save(quickToDraft(parsed, type));
  };

  const openDetailed = () => {
    // 지금까지 해석한 값을 그대로 넘겨 이어서 고친다.
    setDetailInitial(parsed
      ? { ...quickToDraft(parsed, type), label: parsed.fallbackLabel ? "" : parsed.label }
      : { type });
    setError("");
    setMode("detailed");
  };

  const leaveDetailed = () => {
    if (detailedChanged &&
      !window.confirm("자세히 입력에서 변경한 내용을 지울까요?")) return;
    setDetailedChanged(false);
    action.clearError();
    setError("");
    setMode("quick");
  };

  const toggleEditing = (part: "cat" | "date") => setEditing((current) => (current === part ? null : part));

  const chooseCat = (name: string) => {
    fixCat(name);
    setEditing(null);
    // 고른 칩이 사라지므로 포커스를 분류 버튼으로 돌려놓는다.
    catButtonRef.current?.focus({ preventScroll: true });
  };

  const pickFrequent = (r: FrequentRecord) => {
    pick(r);
    setError("");
    inputRef.current?.focus({ preventScroll: true });
  };

  if (mode === "detailed") {
    return (
      <Sheet
        open={open}
        onClose={action.close}
        title="자세히 입력"
        description="날짜·시간·메모까지 적을 수 있어요"
        error={error || action.error}
        footer={
          <>
            <Button size="lg" disabled={saving} onClick={leaveDetailed}>
              <Icon name="chevronLeft" size={16} />
              빠른 기록
            </Button>
            <Button
              type="submit"
              form={formId}
              variant="primary"
              size="lg"
              className={f.grow}
              disabled={saving}
            >
              {saving ? "저장 중…" : "저장"}
            </Button>
          </>
        }
      >
        <TxnForm
          id={formId}
          initial={detailInitial}
          onSubmit={(d) => void save(d)}
          onChangedChange={setDetailedChanged}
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
      error={parsed?.dateError || error || action.error}
      footer={
        <>
          <Button size="lg" disabled={saving} onClick={openDetailed}>
            자세히 입력
          </Button>
          <Button
            variant="primary"
            size="lg"
            className={f.grow}
            disabled={!parsed || !!parsed.dateError || saving}
            onClick={saveQuick}
          >
            {saving ? "저장 중…" : "저장"}
          </Button>
        </>
      }
    >
      <form
        className={f.form}
        onSubmit={(e) => {
          e.preventDefault();
          saveQuick();
        }}
      >
        <TxnTypeSelector
          size="lg"
          value={type}
          onChange={(v) => {
            setType(v);
            edit(text);
            setError("");
          }}
        />

        <Field label="한 줄 기록" hideLabel>
          <input
            ref={inputRef}
            value={text}
            autoComplete="off"
            enterKeyHint="done"
            placeholder={type === "in" ? "예: 월급 320만" : "예: 점심 9500"}
            onChange={(e) => {
              edit(e.target.value);
              if (error) setError("");
            }}
          />
        </Field>

        <section className={styles.result} aria-live="polite" aria-label="해석 결과">
          {parsed ? (
            <>
              <p className={styles.resultAmount}>
                <Amount value={parsed.amount} type={type} size="2xl" />
              </p>
              <p className={styles.resultLabel}>{parsed.label}</p>
              <div className={styles.resultTags}>
                <button
                  ref={catButtonRef}
                  type="button"
                  className={styles.fix}
                  disabled={saving}
                  aria-expanded={editing === "cat"}
                  aria-label={`분류 ${parsed.cat} 고치기`}
                  onClick={() => toggleEditing("cat")}
                >
                  <Badge tone="highlight" className={styles.fixBadge}>
                    <span className={styles.ellipsis}>{parsed.cat}</span>
                    <Icon name="chevronDown" size={12} />
                  </Badge>
                </button>
                <button
                  type="button"
                  className={styles.fix}
                  disabled={saving}
                  aria-expanded={editing === "date"}
                  aria-label={`날짜 ${parsed.dayLabel} 고치기`}
                  onClick={() => toggleEditing("date")}
                >
                  <Badge className={styles.fixBadge}>
                    {parsed.dayLabel}
                    <Icon name="chevronDown" size={12} />
                  </Badge>
                </button>
              </div>
            </>
          ) : (
            <p className={f.hint}>
              어제 커피 4,500 · 3월 2일 점심 1.2만 · 3/2 택시 9500
            </p>
          )}
        </section>

        {parsed && editing === "cat" && (
          <div className={f.group} role="group" aria-labelledby={`${formId}-fix-cat`}>
            <span id={`${formId}-fix-cat`} className={f.groupLabel}>
              분류 고르기
            </span>
            <div className={f.chips}>
              {/* 기본 목록에 없는 분류로 읽었으면 다른 것으로 고친 뒤에도 다시 고를 수 있게 둔다. */}
              {catsWith(type, [readCat]).map((name) => (
                <Chip
                  key={name}
                  selected={parsed.cat === name}
                  className={styles.catChip}
                  disabled={saving}
                  onClick={() => chooseCat(name)}
                >
                  <span className={styles.ellipsis}>{name}</span>
                </Chip>
              ))}
            </div>
          </div>
        )}
        {parsed && editing === "date" && (
          <Field label="날짜">
            <input
              type="date"
              value={parsed.date}
              disabled={saving}
              onChange={(e) => fixDate(e.target.value)}
            />
          </Field>
        )}

        {frequent.length > 0 && (
          <div className={f.group} role="group" aria-labelledby={`${formId}-freq`}>
            <span id={`${formId}-freq`} className={f.groupLabel}>
              자주 쓰는 기록
            </span>
            <div className={f.chipsScroll}>
              {frequent.map((r) => (
                <Chip key={`${r.label}-${r.cat ?? ""}`} disabled={saving || !!parsed?.dateError} onClick={() => pickFrequent(r)}>
                  {r.label} {r.amount.toLocaleString("ko-KR")}
                </Chip>
              ))}
            </div>
          </div>
        )}
      </form>
    </Sheet>
  );
}
