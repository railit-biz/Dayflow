import { useEffect, useRef, useState } from "react";
import type { MemoDoc } from "@/types";

/** 나만 열 수 있는 바로가기를 복사한다. MemoPage 와 모바일이 ?id= 를 읽어 이 메모를 연다. */
export function useMemoLink(id: MemoDoc["id"]) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const copy = async () => {
    const url = new URL("/dashboard/memo", window.location.origin);
    url.searchParams.set("id", String(id));
    try {
      await navigator.clipboard.writeText(url.href);
    } catch {
      window.prompt("아래 링크를 복사해 주세요", url.href);
      return;
    }
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1800);
  };
  return { copied, copy };
}
