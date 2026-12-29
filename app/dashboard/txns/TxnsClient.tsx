"use client";

import { Suspense } from "react";
import { TxnsPage } from "@/screens/txns/TxnsPage";
import { useModalStore } from "@/store/modal";
import type { TxnDraft } from "@/types";

export default function Page() {
  const openTxn = useModalStore((s) => s.openTxn);
  // TxnsPage 가 useSearchParams(?tab=) 를 쓰므로 Suspense 경계 필수.
  return (
    <Suspense fallback={null}>
      <TxnsPage
        onAdd={(prefill?: TxnDraft) => openTxn(prefill)}
        onEditTxn={(txn) => openTxn(txn)}
      />
    </Suspense>
  );
}
