import { useState, type FormEvent } from "react";
import { SUB_CATEGORY_OPTIONS, useSubscriptions } from "@/data/subscriptions";
import { useSubscriptionBilling } from "@/hooks/useSubscriptionBilling";
import { useSubscriptionPrice } from "@/hooks/useSubscriptionPrice";
import { DELETE_FAILED, SAVE_FAILED, useChanged, useSheetAction } from "@/screens/mobile/sheets/useSheetAction";
import type { SubStatus, Subscription } from "@/types";
import { subDraft, type SubPreset } from "./subForm";

/** 구독 시트의 상태와 저장. 연 결제의 결제 월은 next("MM.DD")에 담긴다. */
export function useSubForm(editing: Subscription | undefined, onClose: () => void) {
  const { upsert, remove } = useSubscriptions();
  const [name, setName] = useState(editing?.name ?? "");
  const { amount, formatted, error: invalidPrice, setPrice } = useSubscriptionPrice(editing?.price);
  const billing = useSubscriptionBilling(editing);
  const [cat, setCat] = useState(editing?.cat ?? SUB_CATEGORY_OPTIONS[0].id);
  const [status, setStatus] = useState<SubStatus>(editing?.status ?? "active");
  const [nameError, setNameError] = useState("");
  const [priceError, setPriceError] = useState("");
  const { cycle, day, next } = billing;
  const changed = useChanged([name, formatted, cycle, day, next, cat, status]);
  const action = useSheetAction(onClose, changed && "저장하지 않은 구독 내용을 지울까요?");

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const missingName = !name.trim();
    setNameError(missingName ? "서비스 이름을 적어 주세요" : "");
    setPriceError(invalidPrice);
    if (missingName || invalidPrice) return;
    void action.run(
      () => upsert(subDraft({ name, price: amount, cycle, day, next, cat, status }, editing)),
      editing ? "구독을 저장했어요" : "구독을 추가했어요",
      SAVE_FAILED,
    );
  };

  const del = () => {
    if (!editing) return;
    void action.runDelete(() => remove(editing.id), "구독을 삭제했어요", DELETE_FAILED);
  };

  const changeName = (value: string) => {
    setName(value);
    setNameError("");
  };
  const changePrice = (value: string) => {
    setPrice(value);
    setPriceError("");
  };

  return {
    action, submit, del,
    fields: {
      name, setName: changeName, nameError,
      price: formatted, setPrice: changePrice, priceError,
      billing, cat, setCat, status, setStatus,
      applyPreset: (preset: SubPreset) => {
        changeName(preset.name);
        changePrice(String(preset.price));
        setCat(preset.cat);
      },
    },
  };
}
