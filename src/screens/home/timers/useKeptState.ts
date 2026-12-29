"use client";

import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { usePreferencesStore } from "@/store/preferences";

const kept = new Map<string, unknown>();

/**
 * 다른 화면에 다녀와도 값이 남는 useState. 계정별로 나누고, 새로고침하면 사라진다.
 * 홈을 떠나면 타이머 컴포넌트가 사라지므로 재던 시각을 여기에 남긴다.
 */
export function useKeptState<T>(name: string, initial: T): [T, Dispatch<SetStateAction<T>>] {
  const key = `${usePreferencesStore((s) => s.userId) ?? "guest"}:${name}`;
  const [value, setValue] = useState<T>(() => (kept.has(key) ? (kept.get(key) as T) : initial));
  useEffect(() => {
    kept.set(key, value);
  }, [key, value]);
  return [value, setValue];
}
