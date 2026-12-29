"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  mobileBackHref,
  mobileLocation,
  mobileMemoHref,
  mobileMemoListHref,
  mobileRouteHref,
  type MobileRoute,
  type MobileTab,
} from "./navigation";
import { useOverlayHistory } from "./useOverlayHistory";

interface OpenSheets {
  open: boolean;
  /** 맨 위 시트에 닫기를 요청한다. 저장 중이거나 확인을 취소하면 열린 채로 둔다. */
  requestClose: () => void;
}

export function useMobileNavigation(initialTab: MobileTab, sheets: OpenSheets) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { tab, stackTop, memoId } = mobileLocation(pathname, searchParams, initialTab);
  const pendingHref = useRef<string | null>(null);
  const [newMemoOpen, setNewMemoOpen] = useState(false);
  const newMemoShown = !memoId && tab === "memo" && !stackTop && newMemoOpen;
  const memoDetailsOpen = !!memoId || newMemoShown;

  // 시트와 새 메모는 주소가 없어 방문 기록을 따로 넣는다.
  const overlay = useOverlayHistory(sheets.open || newMemoShown, () => {
    if (sheets.open) {
      sheets.requestClose();
      return;
    }
    // 적던 태그는 포커스를 잃을 때, 제목과 본문은 편집기가 사라질 때 저장된다.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    setNewMemoOpen(false);
  });

  useEffect(() => {
    if (tab !== "memo" || stackTop || memoId) setNewMemoOpen(false);
  }, [tab, stackTop, memoId]);

  // 앱에서 진입한 화면만 브라우저 방문 기록으로 되돌아간다.
  useLayoutEffect(() => {
    if (pendingHref.current !== window.location.pathname + window.location.search) return;
    pendingHref.current = null;
    window.history.replaceState({ ...window.history.state, dayflowMobileVisit: true }, "");
  }, [pathname, searchParams]);

  const push = (href: string) => {
    if (href === window.location.pathname + window.location.search) return;
    overlay.leave((replace) => {
      pendingHref.current = href;
      router[replace ? "replace" : "push"](href, { scroll: false });
    });
  };

  const backOrReplace = (fallback: string) => {
    overlay.whenSettled(() => {
      if (window.history.state?.dayflowMobileVisit) router.back();
      else router.replace(fallback, { scroll: false });
    });
  };

  const navigate = (route: MobileRoute) => {
    if (route !== (stackTop ?? tab)) push(mobileRouteHref(route, tab));
  };

  const popStack = () => {
    if (stackTop) backOrReplace(mobileBackHref(tab, stackTop));
  };

  const openMemo = ({ id }: { id: string | number }) => push(mobileMemoHref(id));
  const closeMemo = () => {
    if (!memoId) {
      setNewMemoOpen(false);
      return;
    }
    const { search, hash } = window.location;
    backOrReplace(mobileMemoListHref(search, hash));
  };

  return {
    tab,
    stackTop,
    memoId,
    memoDetailsOpen,
    navigate,
    popStack,
    openMemo,
    closeMemo,
    openNewMemo: () => setNewMemoOpen(true),
  };
}
