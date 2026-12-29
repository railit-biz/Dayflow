import { useId, type Ref } from "react";
import { TxnTypeSelector } from "@/components/TxnTypeSelector";
import { Amount, Badge, Chip, Field } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import type { FrequentRecord, QuickParse } from "@/lib/txn-parse";
import type { TxnType } from "@/types";
import fields from "../fields.module.css";
import f from "../forms.module.css";
import styles from "./QuickTxnFields.module.css";

export interface QuickTxnFieldsProps {
  type: TxnType;
  onTypeChange: (type: TxnType) => void;
  text: string;
  onTextChange: (text: string) => void;
  /** 해석 결과. 아직 적지 않았으면 null */
  parsed: QuickParse | null;
  frequent: readonly FrequentRecord[];
  onPick: (record: FrequentRecord) => void;
  saving: boolean;
  onSubmit: () => void;
  inputRef?: Ref<HTMLInputElement>;
}

/** 유형 → 한 줄 입력 → 해석 결과 → 자주 쓰는 기록 */
export function QuickTxnFields({
  type, onTypeChange, text, onTextChange, parsed, frequent, onPick, saving, onSubmit, inputRef,
}: QuickTxnFieldsProps) {
  const id = useId();
  return (
    <form
      className={f.form}
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <TxnTypeSelector size="lg" value={type} onChange={onTypeChange} />

      <Field
        label="한 줄 기록"
        hideLabel
        size="lg"
        className={cx(f.quick, styles.quick)}
        hint="어제 커피 4,500 · 3월 2일 점심 1.2만 · 3/2 택시 9500"
      >
        <input
          ref={inputRef}
          value={text}
          autoComplete="off"
          enterKeyHint="done"
          placeholder={type === "in" ? "예: 월급 320만" : "예: 점심 9500"}
          onChange={(e) => onTextChange(e.target.value)}
        />
      </Field>

      <div className={styles.result} role="status" aria-label="해석 결과">
        {parsed ? (
          <>
            <p className={styles.amount}>
              <Amount value={parsed.amount} type={type} size="2xl" />
            </p>
            <div className={styles.summary}>
              <span className={cx(fields.ellipsis, styles.label)}>{parsed.label}</span>
              <Badge tone="highlight">{parsed.cat}</Badge>
              <Badge className={styles.day}>{parsed.dayLabel}</Badge>
            </div>
          </>
        ) : (
          <p className={styles.empty}>적은 내용이 여기에 보여요</p>
        )}
      </div>

      {frequent.length > 0 && (
        <div className={f.group} role="group" aria-labelledby={`${id}-freq`}>
          <span id={`${id}-freq`} className={f.groupLabel}>자주 쓰는 기록</span>
          <div className={styles.frequent}>
            {frequent.map((record) => (
              <Chip
                key={`${record.label}-${record.cat ?? ""}`}
                disabled={saving || !!parsed?.dateError}
                onClick={() => onPick(record)}
              >
                <span className={fields.ellipsis}>{record.label}</span>{" "}
                <span className={styles.price}>{record.amount.toLocaleString("ko-KR")}</span>
              </Chip>
            ))}
          </div>
        </div>
      )}
    </form>
  );
}
