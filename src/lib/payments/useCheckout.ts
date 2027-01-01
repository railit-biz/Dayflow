"use client";
// 카드 등록·변경 시작 + 진행/오류 상태 관리 훅. UpgradeSheet·Profile(모바일)·Account(설정) 공용.
import { useCallback, useEffect, useRef, useState } from "react";
import { openCardWindow, prepareCard, prepareCardChange, type BillingResponse, type CardWindow } from "@/lib/billing/client";
import { cardChangeFailure, failureMessage, isCardWindowCanceled } from "@/lib/billing/messages";
import type { CheckoutBilling } from "./types";

function messageFor(status: number, reason: string): string {
  if (reason === "already_pro" || reason === "already_subscribed") return "이미 Pro 플랜을 이용 중이에요.";
  if (reason === "not_subscribed" || reason === "payment_in_progress") return cardChangeFailure(reason.toUpperCase()) ?? "";
  if (reason === "plan_unavailable") return "플랜을 확인할 수 없어요. 잠시 후 다시 시도해 주세요.";
  if (status === 401) return "로그인 후 이용할 수 있어요.";
  if (status === 501) return failureMessage("NOT_CONFIGURED");
  return "잠시 후 다시 시도해 주세요.";
}

const codeOf = (error: unknown) =>
  error && typeof error === "object" && "code" in error && typeof error.code === "string" ? error.code : "";

/** shown: 화면에 보여 준 조건. 서버가 계산한 조건과 다르면 카드 등록창을 열지 않는다. */
export type ShownTerms = "trial" | "charge" | "resume";

export function useCheckout(refresh: () => void) {
  const pending = useRef(false);
  const mounted = useRef(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  /** check: 서버가 준 조건을 확인한다. 등록창을 열지 않아야 하면 이유를 돌려준다. */
  const open = useCallback(
    async <T extends CardWindow>(
      prepare: () => Promise<BillingResponse<T>>,
      failure: (code: string, kakaopay: boolean) => string | null,
      check?: (card: T) => string | null,
    ) => {
      if (pending.current) return;
      pending.current = true;
      setBusy(true);
      setNotice(null);
      const stop = (message: string | null) => {
        pending.current = false;
        setBusy(false);
        setNotice(message);
      };

      const result = await prepare();
      // 계정 전환 등으로 결제 화면을 떠났다면 늦게 도착한 응답으로 등록창을 열지 않는다.
      if (!mounted.current) return;
      if (!result.ok) {
        stop(messageFor(result.status, result.reason));
        if (result.status === 409) refresh();
        return;
      }
      const problem = check?.(result.data);
      if (problem) {
        stop(problem);
        refresh();
        return;
      }
      try {
        // 등록이 끝나면 페이지가 옮겨 가므로 busy 를 유지한다.
        await openCardWindow(result.data);
      } catch (error) {
        if (!mounted.current) return;
        const code = codeOf(error);
        stop(isCardWindowCanceled(code) ? null : failure(code, !!result.data.portone));
      }
    },
    [refresh],
  );

  const start = useCallback(
    (billing: CheckoutBilling, shown: ShownTerms) =>
      open(() => prepareCard(billing), failureMessage, ({ trial, firstChargeAt }) => {
        const actual: ShownTerms = trial ? "trial" : firstChargeAt ? "resume" : "charge";
        return actual === shown ? null : "결제 조건이 바뀌었어요. 내용을 확인하고 다시 눌러 주세요.";
      }),
    [open],
  );

  const changeCard = useCallback(() => open(prepareCardChange, cardChangeFailure), [open]);

  useEffect(() => {
    mounted.current = true;
    // 결제사 화면에서 브라우저 뒤로 가기로 돌아온 경우에도 다시 선택할 수 있게 한다.
    const onShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      pending.current = false;
      setBusy(false);
      // 되살아난 화면은 떠나기 전의 카드와 구독 상태를 보여 주므로 새로 읽는다.
      refresh();
    };
    window.addEventListener("pageshow", onShow);
    return () => {
      mounted.current = false;
      window.removeEventListener("pageshow", onShow);
    };
  }, [refresh]);

  return { busy, notice, start, changeCard };
}
