import { ModalActionError, ModalCloseButton, type ModalAction } from "@/components/ModalActions";
import { TxnTypeSelector } from "@/components/TxnTypeSelector";
import { Amount, Button, Chip, Field } from "@/components/ui";
import type { FrequentRecord, QuickParse } from "@/lib/txn-parse";
import type { TxnType } from "@/types";
import form from "@/components/ModalForm.module.css";
import styles from "./TxnModal.module.css";

const QUICK_EXAMPLES: Record<TxnType, string[]> = {
  in: ["월급 3,200,000", "환급 12,000"],
  out: ["커피 4500", "점심 9000", "교통 1500", "빵 5000"],
};

interface TxnModalQuickProps {
  action: ModalAction;
  type: TxnType;
  text: string;
  /** 해석한 내용. 적은 것이 없으면 null */
  parsed: QuickParse | null;
  frequent: readonly FrequentRecord[];
  canSave: boolean;
  /** 날짜나 금액이 잘못됐을 때의 안내 */
  problem: string;
  edit: (text: string) => void;
  pick: (record: FrequentRecord) => void;
  changeType: (type: TxnType) => void;
  save: () => void;
  openForm: () => void;
}

/** 빠른 기록 — 한 줄을 적으면 해석한 결과를 바로 보여 준다. */
export function TxnModalQuick({ action, type, text, parsed, frequent, canSave, problem, edit, pick, changeType, save, openForm }: TxnModalQuickProps) {
  return (
    <>
      <div className="modal-head">
        <div>
          <h3>빠른 기록</h3>
          <small>한 줄로 적으면 날짜와 금액, 분류를 알아서 채워요</small>
        </div>
        <ModalCloseButton action={action} />
      </div>
      <div className="modal-body">
        <TxnTypeSelector value={type} onChange={changeType} size="lg" disabled={action.busy} />

        <div>
          <Field label="한 줄 기록" hideLabel className={styles.quickField}
            hint="이렇게도 적을 수 있어요 — 3/2 점심 8000 · 3월 2일 커피 4.5k">
            <input
              className={styles.quickInput}
              value={text}
              onChange={(e) => edit(e.target.value)}
              placeholder={type === "in" ? "예: 월급 3200000" : "예: 점심 8000 식비"}
              autoComplete="off"
              autoFocus
              disabled={action.busy}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) save();
              }}
            />
          </Field>
          {/* 읽어 주는 영역은 늘 두고 내용만 바꾼다. */}
          <div role="status">
            {parsed && (
              <div className={styles.parsed}>
                <Amount size="2xl" type={type} value={parsed.amount} className={styles.parsedAmount} />
                <dl className={styles.parsedList}>
                  <div><dt>내용</dt><dd>{parsed.label}</dd></div>
                  <div><dt>분류</dt><dd>{parsed.cat}</dd></div>
                  <div><dt>날짜</dt><dd>{parsed.dayLabel}</dd></div>
                </dl>
              </div>
            )}
          </div>
        </div>

        <div className={form.group}>
          <span className={form.cap} id="txn-quick-recent">{frequent.length ? "자주 쓰는 기록" : "입력 예시"}</span>
          <div className={form.chipRow} role="group" aria-labelledby="txn-quick-recent">
            {frequent.length ? frequent.map((record) => (
              <Chip key={JSON.stringify([record.label, record.cat])} size="sm" className={styles.recordChip}
                onClick={() => pick(record)} disabled={action.busy || !!parsed?.dateError}>
                <span className={styles.recordLabel}>{record.label}</span>{" "}
                <span className={styles.recordAmount}>{record.amount.toLocaleString("ko-KR")}</span>
              </Chip>
            )) : QUICK_EXAMPLES[type].map((label) => (
              <Chip key={label} size="sm" onClick={() => edit(label)} disabled={action.busy}>{label}</Chip>
            ))}
          </div>
        </div>
      </div>
      <ModalActionError message={problem || action.error} />
      <div className="modal-foot">
        <Button variant="ghost" className={form.edge} onClick={openForm} disabled={action.busy}>자세히 입력</Button>
        <div className={form.spacer} />
        <Button variant="primary" onClick={save} disabled={!canSave || action.busy}>
          {action.busy ? "저장 중…" : "저장하기"}
        </Button>
      </div>
    </>
  );
}
