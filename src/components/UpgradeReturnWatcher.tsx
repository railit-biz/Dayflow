"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import { IconButton } from "@/components/ui";
import { fetchUserPlanClient } from "@/data/plan/useUserPlan";
import { CARD_CHANGED, cardChangeFailure, failureMessage } from "@/lib/billing/messages";
import type { GoogleReturn } from "@/lib/google-calendar/types";
import { refreshPlanAfterCheckout } from "@/lib/payments/checkout-return";
import { queryClient } from "@/lib/query-client";
import { queryKeys } from "@/server/keys";
import { useDataModeStore } from "@/store/dataMode";
import styles from "./UpgradeReturnWatcher.module.css";

const GOOGLE_RESULT: Record<GoogleReturn, string> = {
  connected: "구글 캘린더를 연결했어요. 캘린더와 홈에서 구글 일정을 볼 수 있어요.",
  denied: "구글 캘린더 연결을 취소했어요.",
  scope: "일정을 보려면 구글 화면에서 두 권한을 모두 허용해야 해요. 다시 연결해 주세요.",
  failed: "구글 캘린더를 연결하지 못했어요. 잠시 후 다시 시도해 주세요.",
};

function dropParams(...names: string[]) {
  const url = new URL(window.location.href);
  names.forEach((name) => url.searchParams.delete(name));
  window.history.replaceState(window.history.state, "", url);
}

/** 결제 수단 등록·변경과 구글 캘린더 연결에서 돌아온 결과를 알려 주고 플랜·구독 상태를 새로 읽는다. */
export function UpgradeReturnWatcher() {
  const mode = useDataModeStore((state) => state.mode);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (mode !== "live" || !process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return;
    const params = new URL(window.location.href).searchParams;

    const google = params.get("google");
    if (google && Object.hasOwn(GOOGLE_RESULT, google)) {
      setNotice(GOOGLE_RESULT[google as GoogleReturn]);
      dropParams("google");
      void queryClient.invalidateQueries({ queryKey: queryKeys.googleCalendar });
      return;
    }
    const result = params.get("billing");
    if (result === "failed" || result === "pending") {
      setNotice(result === "failed"
        ? failureMessage(params.get("code") ?? "")
        : "결제 결과를 확인하고 있어요. 하루 안에 자동으로 반영돼요. 다시 결제하지 않아도 돼요.");
      dropParams("billing", "code");
      void queryClient.invalidateQueries({ queryKey: queryKeys.billing });
      return;
    }
    const card = params.get("card");
    if (card === "changed" || card === "failed") {
      setNotice(card === "changed" ? CARD_CHANGED : cardChangeFailure(params.get("code") ?? ""));
      dropParams("card", "code");
      void queryClient.invalidateQueries({ queryKey: queryKeys.billing });
      return;
    }
    if (params.get("upgraded") !== "1") return;

    return refreshPlanAfterCheckout(queryClient, fetchUserPlanClient, (confirmed) => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.billing });
      setNotice(confirmed
        ? "Dayflow Pro를 시작했어요."
        : "카카오페이는 등록했는데 Pro 반영이 늦어지고 있어요. 잠시 후 새로고침해 주세요.");
      if (new URL(window.location.href).searchParams.get("upgraded") === "1") dropParams("upgraded");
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
