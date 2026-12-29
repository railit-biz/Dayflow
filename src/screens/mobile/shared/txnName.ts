import { formatAmount } from "@/lib/format";
import type { Txn } from "@/types";

/** 목록의 버튼과 삭제 확인에서 거래를 가리키는 이름. 예: "점심 −₩9,500" */
export function txnName(txn: Pick<Txn, "label" | "cat" | "amount" | "type">): string {
  return `${txn.label || txn.cat || "거래"} ${formatAmount(txn.amount, { type: txn.type })}`;
}
