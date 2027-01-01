"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { IconButton } from "@/components/ui";
import { fetchUserPlanClient } from "@/data/plan/useUserPlan";
import { isKakaopayReturn } from "@/lib/billing/card-return";
import { cardChanged, cardChangeFailure, failureMessage } from "@/lib/billing/messages";
import { refreshPlanAfterCheckout } from "@/lib/payments/checkout-return";
import { queryClient } from "@/lib/query-client";
import { queryKeys } from "@/server/keys";
import { useDataModeStore } from "@/store/dataMode";
import styles from "./UpgradeReturnWatcher.module.css";

function dropParams(...names: string[]) {
  const url = new URL(window.location.href);
  names.forEach((name) => url.searchParams.delete(name));
  window.history.replaceState(window.history.state, "", url);
}

/** 카드 등록·변경에서 돌아온 결과를 알려 주고 플랜·구독 상태를 새로 읽는다. */
export function UpgradeReturnWatcher() {
  const mode = useDataModeStore((state) => state.mode);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (mode !== "live" || !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return;
    const params = new URL(window.location.href).searchParams;
    const kakaopay = isKakaopayReturn(params);

    const result = params.get("billing");
    if (result === "failed" || result === "pending") {
      setNotice(result === "failed"
        ? failureMessage(params.get("code") ?? "", kakaopay)
        : "결제 결과를 확인하고 있어요. 하루 안에 자동으로 반영돼요. 다시 결제하지 않아도 돼요.");
      dropParams("billing", "code", "message", "orderId", "via");
      void queryClient.invalidateQueries({ queryKey: queryKeys.billing });
      return;
    }
    const card = params.get("card");
    if (card === "changed" || card === "failed") {
      setNotice(card === "changed" ? cardChanged(kakaopay) : cardChangeFailure(params.get("code") ?? "", kakaopay));
      dropParams("card", "code", "message", "orderId", "via");
      void queryClient.invalidateQueries({ queryKey: queryKeys.billing });
      return;
    }
    if (params.get("upgraded") !== "1") return;

    return refreshPlanAfterCheckout(queryClient, fetchUserPlanClient, (confirmed) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.billing });
      setNotice(confirmed
        ? "Dayflow Pro를 시작했어요."
        : `${kakaopay ? "카카오페이는" : "카드는"} 등록했는데 Pro 반영이 늦어지고 있어요. 잠시 후 새로고침해 주세요.`);
      if (new URL(window.location.href).searchParams.get("upgraded") === "1") dropParams("upgraded", "via");
    });
  }, [mode]);

  if (!notice) return null;
  return (
    <div className={styles.notice} role="status">
      <p className={styles.text}>{notice}</p>
      <IconButton aria-label="닫기" variant="ghost" onClick={() => setNotice(null)}>
        <Icon name="x" size={18} />
      </IconButton>
    </div>
  );
}
