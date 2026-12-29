import { useCallback, useEffect, useRef, useState } from "react";
import { useEscapeKey } from "@/lib/useEscapeKey";

/** 좁은 화면의 펼친 메뉴. Esc 로 닫으면 메뉴 버튼으로 돌아가고, 열린 동안 뒤 화면은 스크롤되지 않는다. */
export function useLandingMenu() {
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useEscapeKey(() => {
    setOpen(false);
    toggleRef.current?.focus();
  }, open);

  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia("(min-width: 981px)");
    const closeOnDesktop = () => {
      if (desktop.matches) setOpen(false);
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    desktop.addEventListener("change", closeOnDesktop);
    closeOnDesktop();
    return () => {
      desktop.removeEventListener("change", closeOnDesktop);
      document.body.style.overflow = previous;
    };
  }, [open]);

  return { open, close, toggle: () => setOpen((value) => !value), toggleRef };
}
