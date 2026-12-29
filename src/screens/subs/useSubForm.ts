import { useState, type FormEvent } from "react";
import { DELETE_FAILED, SAVE_FAILED, useModalAction } from "@/components/ModalActions";
import { monthlyCost } from "@/data/subscriptions";
import { useSubscriptionBilling } from "@/hooks/useSubscriptionBilling";
import { useSubscriptionPrice } from "@/hooks/useSubscriptionPrice";
import type { SubStatus, Subscription } from "@/types";
import { yearlyCost } from "./subsModel";

export type SubDraft = Omit<Subscription, "id"> & Partial<Pick<Subscription, "id">>;

export interface UseSubFormOptions {
  /** 수정할 구독. 없으면 새로 추가한다. */
  sub?: Subscription | null;
  today: Date;
  onSave: (sub: SubDraft) => Promise<unknown>;
  onDelete: (id: Subscription["id"]) => Promise<unknown>;
  onClose: () => void;
}

/** 구독 입력창의 상태와 저장·삭제 */
export function useSubForm({ sub, today, onSave, onDelete, onClose }: UseSubFormOptions) {
  const [name, setName] = useState(sub?.name ?? "");
  const price = useSubscriptionPrice(sub?.price);
  const billing = useSubscriptionBilling(sub);
  const [cat, setCat] = useState(sub?.cat ?? "기타");
  const [status, setStatus] = useState<SubStatus>(sub?.status ?? "active");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const action = useModalAction(onClose);

  const { cycle, day, next } = billing;
  const cost = { cycle, price: price.amount };

  const save = (event: FormEvent) => {
    event.preventDefault();
    if (action.busy || confirmDelete) return;
    setSubmitted(true);
    const trimmed = name.trim();
    if (!trimmed || price.error) return;
    void action.run(() => onSave({
      ...sub,
      name: trimmed,
      ...cost,
      day,
      next,
      cat,
      // 색·머리글자는 카테고리와 이름을 따라간다.
      color: undefined,
      initial: undefined,
      status,
      started: sub?.started ?? `${today.getFullYear()}.${String(today.getMonth() + 1).padStart(2, "0")}`,
    }), SAVE_FAILED);
  };

  return {
    action,
    isNew: !sub,
    name,
    setName,
    nameError: submitted && !name.trim() ? "서비스 이름을 적어 주세요." : "",
    price: price.formatted,
    setPrice: price.setPrice,
    priceError: submitted ? price.error : "",
    billing,
    cat,
    setCat,
    status,
    setStatus,
    /** 금액이 올바를 때만 보이는 요약 */
    summary: price.error ? null : { cycle, perYear: yearlyCost(cost), perMonth: monthlyCost(cost) },
    confirmDelete,
    setConfirmDelete,
    save,
    remove: sub ? () => void action.run(() => onDelete(sub.id), DELETE_FAILED) : undefined,
  };
}
