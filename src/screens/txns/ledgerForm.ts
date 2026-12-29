import type { GoalInput } from "@/lib/savings";
import { txnAmountError } from "@/lib/txn-parse";

// 거래 관리 폼(예산·반복 거래·저축 목표)의 검증과 표기. PC 탭과 모바일 패널이 함께 쓴다.

/** 숫자만 남긴다. 칸의 값은 이 문자열로 들고 있고 보여 줄 때만 쉼표를 넣는다. */
export const moneyDigits = (value: string, max: number) => value.replace(/\D/g, "").slice(0, max);

export const formatDigits = (digits: string) => digits ? Number(digits).toLocaleString("ko-KR") : "";

export interface RuleFormError {
  field: "amount" | "label";
  message: string;
}

/** needsLabel: 거래명을 직접 적는 폼(새 반복 거래)인지 */
export function ruleFormError(amount: string, label: string, needsLabel: boolean): RuleFormError | null {
  const message = txnAmountError(Number(amount));
  if (message) return { field: "amount", message };
  return needsLabel && !label.trim() ? { field: "label", message: "거래명을 적어 주세요." } : null;
}

/** 목표 폼이 들고 있는 값. 금액은 숫자 문자열이다. */
export type GoalDraft = Record<keyof GoalInput, string>;
export const EMPTY_GOAL: GoalDraft = { name: "", target: "", saved: "", deadline: "" };

export function goalDraft({ name, target, saved, deadline }: GoalInput): GoalDraft {
  return { name, target: String(target), saved: String(saved), deadline };
}

export function parseGoal(draft: GoalDraft): { values: GoalInput } | { error: string } {
  const values = {
    name: draft.name.trim(), target: Number(draft.target), saved: Number(draft.saved), deadline: draft.deadline,
  };
  return values.name && values.target >= 1 ? { values }
    : { error: "목표 이름과 1원 이상의 목표 금액을 입력해 주세요." };
}

export type ListState = "loading" | "failed" | "empty" | "ready";

/** 목록 자리에 무엇을 보일지. 불러오지 못했을 때 "아직 없어요"라고 하지 않는다. */
export function listState(count: number, busy: boolean, error: string): ListState {
  if (count > 0) return "ready";
  if (error) return "failed";
  return busy ? "loading" : "empty";
}
