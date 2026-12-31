import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/** 이 기기의 단축키 표기. 맥이면 "⌘K", 아니면 "Ctrl K". 서버와 hydration 첫 렌더는 "Ctrl K" 다. */
export function useShortcutLabel(key: string): string {
  const mac = useSyncExternalStore(
    noopSubscribe,
    () => /Mac|iPhone|iPad/.test(navigator.userAgent),
    () => false,
  );
  return mac ? `⌘${key}` : `Ctrl ${key}`;
}
