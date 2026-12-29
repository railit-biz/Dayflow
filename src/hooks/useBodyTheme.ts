import { useEffect } from "react";
import type { AccentColor, Tweaks } from "@/types";

const ACCENT_COLORS: Record<AccentColor, string> = {
  yellow: "#ffe27a",
  coral: "#ffb38a",
  mint: "#b9e7c9",
  lilac: "#d4c1f0",
};

/** 다크 모드와 포인트 컬러를 문서에 적용하고, 화면을 떠날 때 되돌린다. 대시보드와 도구가 함께 쓴다. */
export function useBodyTheme({ dark, accent }: Pick<Tweaks, "dark" | "accent">): void {
  useEffect(() => {
    document.body.classList.toggle("dark", !!dark);
  }, [dark]);
  useEffect(() => {
    document.documentElement.style.setProperty("--yellow", ACCENT_COLORS[accent] || ACCENT_COLORS.yellow);
  }, [accent]);
  useEffect(() => () => {
    document.body.classList.remove("dark");
    document.documentElement.style.removeProperty("--yellow");
  }, []);
}
