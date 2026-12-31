import { useId, useState, type Ref } from "react";
import { Icon } from "@/components/Icon";
import { TxnTypeSelector } from "@/components/TxnTypeSelector";
import { Amount, Badge, Button, Chip, Field } from "@/components/ui";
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
  /** 고를 수 있는 분류 */
  cats: readonly string[];
  onCat: (cat: string) => void;
  onDate: (date: string) => void;
  frequent: readonly FrequentRecord[];
  onPick: (record: FrequentRecord) => void;
  saving: boolean;
  onSubmit: () => void;
  inputRef?: Ref<HTMLInputElement>;
}

/** 유형 → 한 줄 입력 → 해석 결과(누르면 분류와 날짜를 그 자리에서 고친다) → 자주 쓰는 기록 */
export function QuickTxnFields({
  type, onTypeChange, text, onTextChange, parsed, cats, onCat, onDate, frequent, onPick, saving, onSubmit, inputRef,
}: QuickTxnFieldsProps) {
  const id = useId();
  const [editing, setEditing] = useState<"cat" | "date" | null>(null);
  const toggle = (part: "cat" | "date") => setEditing((current) => (current === part ? null : part));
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
              <Button variant="ghost" className={styles.part} disabled={saving} aria-expanded={editing === "cat"}
                aria-label={`분류 ${parsed.cat} 고치기`} onClick={() => toggle("cat")}>
                <Badge tone="highlight">
                  <span className={fields.ellipsis}>{parsed.cat}</span>
                  <Icon name="chevronDown" size={14} />
                </Badge>
              </Button>
              <Button variant="ghost" className={styles.part} disabled={saving} aria-expanded={editing === "date"}
                aria-label={`날짜 ${parsed.dayLabel} 고치기`} onClick={() => toggle("date")}>
                <Badge className={styles.day}>
                  {parsed.dayLabel}
                  <Icon name="chevronDown" size={14} />
                </Badge>
              </Button>
            </div>
          </>
        ) : (
          <p className={styles.empty}>적은 내용이 여기에 보여요</p>
        )}
      </div>

      {parsed && editing === "cat" && (
        <div className={f.group} role="group" aria-labelledby={`${id}-cat`}>
          <span id={`${id}-cat`} className={f.groupLabel}>분류 고르기</span>
          <div className={cx(f.catGrid, fields.quiet)}>
            {cats.map((name) => (
              <Chip
                key={name}
                selected={parsed.cat === name}
                className={name.length > 3 ? f.wide : undefined}
                disabled={saving}
                onClick={() => {
                  onCat(name);
                  setEditing(null);
                }}
              >
                <span className={fields.ellipsis}>{name}</span>
              </Chip>
            ))}
          </div>
        </div>
      )}
      {parsed && editing === "date" && (
        <Field label="날짜" labelPosition="inside">
          <input type="date" value={parsed.date} disabled={saving} onChange={(e) => onDate(e.target.value)} />
        </Field>
      )}

      {frequent.length > 0 && (
        <div className={f.group} role="group" aria-labelledby={`${id}-freq`}>
          <span id={`${id}-freq`} className={f.groupLabel}>자주 쓰는 기록</span>
          <div className={cx(styles.frequent, fields.quiet)}>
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
