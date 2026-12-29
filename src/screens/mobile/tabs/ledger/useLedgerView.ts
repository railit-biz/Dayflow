import { useSearchParams } from "next/navigation";
import { parseTxnTab, txnTabHref, type TxnTab } from "@/screens/txns/txnTabs";

/**
 * 방문 기록에 남길 우리 값만 고른다. Next 는 __NA 가 든 상태로 부르면 자기가 바꾼 주소로 보고
 * useSearchParams 를 갱신하지 않는다. 뺀 값은 Next 가 다시 채운다.
 */
export function ownHistoryState(state: Record<string, unknown> | null): Record<string, unknown> {
  const { __NA, _N, __PRIVATE_NEXTJS_INTERNALS_TREE, ...own } = state ?? {};
  void [__NA, _N, __PRIVATE_NEXTJS_INTERNALS_TREE];
  return own;
}

/** 거래 탭의 보기. PC 와 같은 주소(?tab=)를 쓰고, 칩으로 바꿀 때는 방문 기록을 쌓지 않는다. */
export function useLedgerView() {
  const view = parseTxnTab(useSearchParams().get("tab"));
  const setView = (next: TxnTab) =>
    window.history.replaceState(ownHistoryState(window.history.state), "", txnTabHref(next));
  return [view, setView] as const;
}
