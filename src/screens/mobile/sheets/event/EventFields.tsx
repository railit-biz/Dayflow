import type { FormEvent } from "react";
import { Button, Chip, Dot, Field, Segmented } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { eventColor } from "@/lib/categories";
import { fmtDate, fmtTime, type ParsedEvent } from "@/lib/event-parse";
import type { EventRepeat } from "@/types";
import { eventCategories, type EventErrors, type EventValues } from "./eventForm";
import fields from "../fields.module.css";
import f from "../forms.module.css";
import styles from "./EventFields.module.css";

const TIME_OPTIONS = [
  { value: "time", label: "시간 지정" },
  { value: "allDay", label: "종일" },
] as const;

const REPEAT_OPTIONS: ReadonlyArray<{ value: EventRepeat; label: string }> = [
  { value: "none", label: "안 함" },
  { value: "매일", label: "매일" },
  { value: "매주", label: "매주" },
  { value: "매월", label: "매월" },
];

export interface EventQuickProps {
  text: string;
  onChange: (text: string) => void;
  /** 해석 결과. 아직 적지 않았으면 null */
  parsed: ParsedEvent | null;
  onApply: () => void;
}

export interface EventFieldsProps {
  id: string;
  /** 새 일정일 때만. 수정에는 한 줄 입력이 없다. */
  quick?: EventQuickProps;
  values: EventValues;
  errors: EventErrors;
  /** 저장된 색. 목록에 없는 예전 분류의 점에 쓴다. */
  savedColor?: string;
  onChange: (patch: Partial<EventValues>) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export function EventFields({ id, quick, values, errors, savedColor, onChange, onSubmit }: EventFieldsProps) {
  return (
    <form id={id} className={f.form} onSubmit={onSubmit} noValidate>
      {quick && <EventQuick {...quick} />}

      <div className={fields.stack}>
        <Field label="제목" labelPosition="inside" error={errors.title}>
          <input
            value={values.title}
            enterKeyHint="next"
            placeholder="무슨 일정인가요?"
            onChange={(e) => onChange({ title: e.target.value })}
          />
        </Field>

        <div className={cx(f.pair, fields.dates, styles.pair)}>
          <Field label="날짜" labelPosition="inside" error={errors.date}>
            <input
              type="date"
              value={values.date}
              required
              onChange={(e) => onChange({ date: e.target.value })}
            />
          </Field>
          <Segmented
            size="lg"
            aria-label="시간"
            block
            className={styles.timeMode}
            value={values.allDay ? "allDay" : "time"}
            onChange={(v) => onChange({ allDay: v === "allDay" })}
            options={TIME_OPTIONS}
          />
        </div>

        {!values.allDay && (
          <div className={cx(f.pair, fields.dates)}>
            <Field label="시작" labelPosition="inside" error={errors.start}>
              <input
                type="time"
                value={values.start}
                onChange={(e) => onChange({ start: e.target.value })}
              />
            </Field>
            <Field label="끝" labelPosition="inside" error={errors.end}>
              <input
                type="time"
                value={values.end}
                onChange={(e) => onChange({ end: e.target.value })}
              />
            </Field>
          </div>
        )}
      </div>

      <div className={f.group} role="group" aria-labelledby={`${id}-cat`}>
        <span id={`${id}-cat`} className={f.groupLabel}>분류</span>
        <div className={styles.cats}>
          {eventCategories(values.cat).map((cat) => (
            <Chip
              key={cat}
              selected={values.cat === cat}
              className={cat.length > 3 ? styles.wide : undefined}
              onClick={() => onChange({ cat })}
            >
              <Dot color={eventColor({ cat, color: savedColor })} />
              <span className={fields.ellipsis}>{cat}</span>
            </Chip>
          ))}
        </div>
      </div>

      <div className={f.group}>
        <span id={`${id}-repeat`} className={f.groupLabel}>반복</span>
        <Segmented
          size="lg"
          aria-labelledby={`${id}-repeat`}
          block
          value={values.repeat}
          onChange={(repeat) => onChange({ repeat })}
          options={REPEAT_OPTIONS}
        />
      </div>

      <div className={fields.stack}>
        <Field label="장소" labelPosition="inside">
          <input
            value={values.place}
            enterKeyHint="next"
            placeholder="예: 회의실 A · 온라인"
            onChange={(e) => onChange({ place: e.target.value })}
          />
        </Field>
        <Field label="메모" labelPosition="inside">
          <textarea
            value={values.memo}
            rows={1}
            placeholder="준비물, 링크 등 (선택)"
            onChange={(e) => onChange({ memo: e.target.value })}
          />
        </Field>
      </div>
    </form>
  );
}

function EventQuick({ text, onChange, parsed, onApply }: EventQuickProps) {
  return (
    <div className={f.group}>
      <div className={styles.quick}>
        <Field label="빠르게 적기" error={parsed?.error}>
          <input
            value={text}
            autoComplete="off"
            enterKeyHint="done"
            placeholder="내일 오후 3시 팀 미팅"
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              // 한글 조합 중 Enter 는 무시 — 조합 확정 키 오작동 방지
              if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                e.preventDefault();
                onApply();
              }
            }}
          />
        </Field>
        <Button onClick={onApply} disabled={!parsed || !!parsed.error}>
          채우기
        </Button>
      </div>
      <p className={f.hint} aria-live="polite">
        {parsed && !parsed.error
          ? `${parsed.title || "제목 없음"} · ${fmtDate(parsed.date)} · ${
              parsed.allDay ? "종일" : fmtTime(parsed.hour, parsed.min)
            } · ${parsed.cat}`
          : !parsed && "한 줄로 적으면 아래 칸을 채워 드려요"}
      </p>
    </div>
  );
}
