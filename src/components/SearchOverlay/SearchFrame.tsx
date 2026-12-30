"use client";

import { useEffect, useRef, type KeyboardEventHandler, type ReactNode, type RefObject } from "react";
import { Icon } from "@/components/Icon";
import { IconButton, Kbd } from "@/components/ui";
import a11y from "@/components/ui/visuallyHidden.module.css";
import { useDialog } from "@/hooks/useDialog";
import { useShortcutLabel } from "@/lib/useShortcutLabel";
import styles from "./SearchFrame.module.css";

// 전체 검색(⌘K)과 메모 빠른 검색이 함께 쓰는 검색창 틀. 열려 있을 때만 그린다.

export interface SearchFrameProps {
  /** 대화 상자 이름 */
  label: string;
  inputLabel: string;
  placeholder: string;
  query: string;
  onQuery: (query: string) => void;
  onKeyDown: KeyboardEventHandler<HTMLInputElement>;
  inputRef?: RefObject<HTMLInputElement | null>;
  /** 오른쪽 "결과 23개". 낭독은 announcement 가 맡는다. */
  count?: number;
  /** 화면 낭독기에 알리는 결과 */
  announcement: string;
  /** 고른 줄이 바뀔 때마다 달라지는 값. 그 줄이 보이게 스크롤한다. */
  activeKey: string;
  /** 바닥 오른쪽 단축키의 설명 */
  shortcutHint: string;
  onClose: () => void;
  children: ReactNode;
}

export function SearchFrame({
  label, inputLabel, placeholder, query, onQuery, onKeyDown, inputRef, count, announcement, activeKey, shortcutHint, onClose, children,
}: SearchFrameProps) {
  const panel = useDialog(true, onClose);
  const shortcut = useShortcutLabel("K");
  const results = useRef<HTMLDivElement>(null);
  useEffect(() => {
    results.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: "nearest" });
  }, [activeKey]);

  return (
    <div
      role="presentation"
      className={styles.backdrop}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div ref={panel} tabIndex={-1} className={styles.panel} role="dialog" aria-modal="true" aria-label={label}>
        <div className={styles.inputRow}>
          <Icon name="search" size={20} />
          <input
            ref={inputRef}
            value={query}
            placeholder={placeholder}
            aria-label={inputLabel}
            onChange={(event) => onQuery(event.target.value)}
            onKeyDown={onKeyDown}
          />
          {count !== undefined && <span className={styles.count} aria-hidden="true">결과 {count}개</span>}
          <IconButton size="sm" variant="ghost" className={styles.close} aria-label="닫기" onClick={onClose}>
            <Icon name="x" size={16} />
          </IconButton>
        </div>
        <span className={a11y.visuallyHidden} role="status" aria-atomic="true">{announcement}</span>
        <div ref={results} className={styles.results}>{children}</div>
        <div className={styles.foot}>
          <span><Kbd>↑</Kbd> <Kbd>↓</Kbd> 이동</span>
          <span><Kbd>↵</Kbd> 선택</span>
          <span><Kbd>ESC</Kbd> 닫기</span>
          <span className={styles.shortcut}><Kbd>{shortcut}</Kbd> {shortcutHint}</span>
        </div>
      </div>
    </div>
  );
}

export interface SearchRowProps {
  icon: string;
  title: string;
  sub?: string;
  value?: string;
  valueTone?: "income" | "expense";
  active: boolean;
  onPick: () => void;
  onHover: () => void;
}

/** 결과 한 줄. 고른 줄에만 ↵ 가 보인다. */
export function SearchRow({ icon, title, sub, value, valueTone, active, onPick, onHover }: SearchRowProps) {
  return (
    <button type="button" className={styles.row} data-active={active} onClick={onPick} onMouseEnter={onHover}>
      <span className={styles.icon}><Icon name={icon} size={18} /></span>
      <span className={styles.main}>
        <b>{title}</b>
        {sub && <span className={styles.sub}>{sub}</span>}
      </span>
      {value && <span className={styles.value} data-tone={valueTone}>{value}</span>}
      {active && <Kbd aria-hidden="true">↵</Kbd>}
    </button>
  );
}
