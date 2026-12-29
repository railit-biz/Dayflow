import type { FormEvent } from "react";
import { Icon } from "@/components/Icon";
import { StickyPaper } from "@/components/Paper";
import { cx } from "@/components/ui/cx";
import { STICKY_COLORS } from "@/data/sticky-notes";
import type { StickyColor } from "@/types";
import f from "../forms.module.css";
import styles from "./StickyFields.module.css";

export interface StickyFieldsProps {
  id: string;
  color: StickyColor;
  setColor: (color: StickyColor) => void;
  title: string;
  setTitle: (value: string) => void;
  text: string;
  setText: (value: string) => void;
  /** 제목과 내용이 모두 비었을 때의 안내 */
  error: string;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

/** 색을 고르면 그 색 종이 위에 바로 적는다. */
export function StickyFields({
  id, color, setColor, title, setTitle, text, setText, error, onSubmit,
}: StickyFieldsProps) {
  const invalid = error ? { "aria-invalid": true, "aria-describedby": `${id}-error` } : {};
  return (
    <form id={id} className={f.form} onSubmit={onSubmit} noValidate>
      <div className={f.group} role="group" aria-labelledby={`${id}-color`}>
        <span id={`${id}-color`} className={f.groupLabel}>색</span>
        <div className={styles.swatches}>
          {STICKY_COLORS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              className={cx(styles.swatch, styles[value])}
              aria-pressed={color === value}
              onClick={() => setColor(value)}
            >
              {color === value && <Icon name="check" size={16} />}
              {label}
            </button>
          ))}
        </div>
      </div>

      <StickyPaper color={color} className={styles.paper}>
        <label htmlFor={`${id}-title`}>제목</label>
        <input
          {...invalid}
          id={`${id}-title`}
          value={title}
          enterKeyHint="next"
          placeholder="예: 살 것"
          onChange={(e) => setTitle(e.target.value)}
        />
        <label htmlFor={`${id}-text`} className={styles.textLabel}>내용</label>
        <textarea
          {...invalid}
          id={`${id}-text`}
          value={text}
          rows={4}
          placeholder="메모를 적어 주세요"
          onChange={(e) => setText(e.target.value)}
        />
      </StickyPaper>
      {error && <p id={`${id}-error`} className={styles.error} role="alert">{error}</p>}
    </form>
  );
}
