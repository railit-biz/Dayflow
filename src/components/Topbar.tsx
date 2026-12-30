"use client";
// 홈 상단 줄. 표시 전용: 값과 동작은 모두 props 로 받는다.
import { useState, type KeyboardEvent, type ReactNode } from "react";
import { Icon } from "@/components/Icon";
import { Button, Field, IconButton, Kbd } from "@/components/ui";
import { DOW, toLocalYmd } from "@/lib/date";
import { useShortcutLabel } from "@/lib/useShortcutLabel";
import s from "./Topbar.module.css";

const DEFAULT_HEADLINE = "오늘도 차근차근 적어봐요";

export interface TopbarProps {
  /** 오늘 날짜 (useToday) */
  today: Date;
  /** 제목. 없거나 빈 문자열이면 "오늘도 차근차근 적어봐요" */
  headline?: string;
  /** 빠른 기록 입력에서 Enter. 주면 입력칸이 보이고, 호출 뒤 입력칸을 비운다. */
  onQuickEntry?: (text: string) => void;
  /** 검색 버튼. 주면 버튼이 보인다. */
  onSearch?: () => void;
  /** 현재 다크 모드 여부 — 테마 버튼 아이콘·이름에 쓴다. */
  dark?: boolean;
  /** 테마 전환. 주면 버튼이 보인다. */
  onToggleDark?: () => void;
  /** 검색 다음에 놓을 집중 타이머 버튼 */
  timerSlot?: ReactNode;
  /** 타이머 다음, 테마 버튼 앞에 놓을 위젯 편집 버튼 */
  widgetSlot?: ReactNode;
}

function formatToday(d: Date): string {
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${DOW[d.getDay()]}요일`;
}

export function Topbar({
  today,
  headline,
  onQuickEntry,
  onSearch,
  dark,
  onToggleDark,
  timerSlot,
  widgetSlot,
}: TopbarProps) {
  const themeLabel = dark ? "라이트 모드로 바꾸기" : "다크 모드로 바꾸기";
  const shortcut = useShortcutLabel("K");

  return (
    <header className={s.topbar}>
      <div className={s.topbarTitle}>
        <time className={s.topbarDate} dateTime={toLocalYmd(today)}>
          {formatToday(today)}
        </time>
        <h1 className={s.topbarHeadline}>{headline || DEFAULT_HEADLINE}</h1>
      </div>

      <div className={s.topbarActions}>
        {onQuickEntry && <QuickEntry onSubmit={onQuickEntry} />}
        {onSearch && (
          <Button
            variant="secondary"
            onClick={onSearch}
            aria-keyshortcuts="Meta+K Control+K"
          >
            <Icon name="search" size={16} />
            검색
            <Kbd aria-hidden="true">{shortcut}</Kbd>
          </Button>
        )}
        {timerSlot}
        {widgetSlot}
        {onToggleDark && (
          <IconButton
            aria-label={themeLabel}
            title={themeLabel}
            onClick={onToggleDark}
          >
            <Icon name={dark ? "sun" : "moon"} size={18} />
          </IconButton>
        )}
      </div>
    </header>
  );
}

function QuickEntry({ onSubmit }: { onSubmit: (text: string) => void }) {
  const [value, setValue] = useState("");

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    // 한글 조합 중 Enter(조합 확정)는 기록으로 보지 않는다.
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    const text = value.trim();
    if (!text) return;
    e.preventDefault();
    onSubmit(text);
    setValue("");
  };

  return (
    <Field
      label="빠른 기록"
      hideLabel
      leading={<Icon name="plus" size={16} />}
      className={s.quickEntry}
    >
      <input
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="점심 9500 — 한 줄로 기록해요"
        autoComplete="off"
        enterKeyHint="done"
      />
    </Field>
  );
}
