import { useId, useState } from "react";
import { ModalActionError, ModalCloseButton, SAVE_FAILED, type ModalAction } from "@/components/ModalActions";
import { Badge, Button, Dot } from "@/components/ui";
import layout from "@/components/ModalForm.module.css";
import accessibility from "@/components/ui/visuallyHidden.module.css";
import { eventColor } from "@/lib/categories";
import type { EventDraft } from "@/types";
import { parseQuick, QUICK_EXAMPLES, quickDraft, quickFormDraft, quickWhen } from "./quickEvent";
import styles from "./EventModal.module.css";

export interface EventQuickProps {
  action: ModalAction;
  today: Date;
  initialText?: string;
  onSave: (event: EventDraft) => Promise<unknown>;
  /** 자세히 입력 — 지금까지 해석한 내용과 적던 한 줄을 넘긴다. */
  onDetailed: (draft: EventDraft, text: string) => void;
}

/** 빠른 일정 — 한 줄로 적으면 해석해서 저장 */
export function EventQuick({ action, today, initialText = "", onSave, onDetailed }: EventQuickProps) {
  const examplesId = useId();
  const [text, setText] = useState(initialText);
  const parsed = parseQuick(text, today);
  const ready = parsed && !parsed.error ? parsed : null;

  const save = () => {
    if (ready) void action.run(() => onSave(quickDraft(ready)), SAVE_FAILED);
  };

  return (
    <>
      <div className="modal-head">
        <div>
          <h3>빠른 일정</h3>
          <small>한 줄로 적으면 날짜와 시간을 알아서 채워요</small>
        </div>
        <ModalCloseButton action={action} />
      </div>
      <div className="modal-body">
        <input
          className={styles.quickInput}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="예: 내일 오후 3시 팀 미팅"
          aria-label="일정 한 줄 입력"
          autoComplete="off"
          autoFocus
          disabled={action.busy}
          onKeyDown={(e) => {
            // 한글 조합 중 Enter(isComposing)는 무시 — 조합 확정 키로 저장되는 사고 방지
            if (e.key === "Enter" && !e.nativeEvent.isComposing) save();
          }}
        />

        {ready && (
          <div className={styles.preview} aria-live="polite">
            <Dot color={eventColor(ready)} size={10} />
            <div className={styles.previewBody}>
              <p className={styles.previewTitle}>{ready.title}</p>
              <p className={styles.previewWhen}>{quickWhen(ready)}</p>
            </div>
            <Badge tone="highlight">{ready.cat}</Badge>
          </div>
        )}

        <div>
          <h4 id={examplesId} className={styles.exampleHead}>이렇게 적어보세요</h4>
          <ul className={styles.examples} aria-labelledby={examplesId}>
            {QUICK_EXAMPLES.map((example) => (
              <li key={example.text}>
                <button
                  type="button"
                  className={styles.example}
                  onClick={() => setText(example.text)}
                  disabled={action.busy}
                >
                  <b>{example.text}</b> <span>{example.when}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className={styles.tip}>
            반복과 종일도 돼요: 매주 화요일 9시 · 5/15 종일 · 오전 11시 30분
          </p>
        </div>
      </div>
      <ModalActionError message={action.error || parsed?.error || ""} />
      <span className={accessibility.visuallyHidden} role="status">{action.busy ? "저장 중…" : ""}</span>
      <div className="modal-foot">
        <Button
          variant="ghost"
          className={layout.edge}
          onClick={() => onDetailed(quickFormDraft(parsed, text), text)}
          disabled={action.busy}
        >
          자세히 입력
        </Button>
        <div className={layout.spacer} />
        <Button variant="primary" onClick={save} disabled={!ready || action.busy}>
          {action.busy ? "저장 중…" : "저장하기"}
        </Button>
      </div>
    </>
  );
}
