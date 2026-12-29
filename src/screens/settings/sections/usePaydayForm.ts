import { useState } from "react";
import type { SetPreference } from "@/data/preferences";
import { DEFAULT_PAYDAY } from "@/lib/payday";
import type { Tweaks } from "@/types";
import { parsePaydayInput } from "./paydayInput";

export type PaydayType = NonNullable<Tweaks["paydayType"]>;

/** 월급일 설정. 방식은 고르면 바로, 고정일은 칸을 나가거나 Enter 를 누르면 저장한다. */
export function usePaydayForm(tweaks: Tweaks, setTweak: SetPreference) {
  const payday = tweaks.payday ?? DEFAULT_PAYDAY;
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState("");

  const edit = (value: string | null) => {
    setDraft(value);
    setError("");
  };
  const commit = () => {
    if (draft === null) return;
    const day = parsePaydayInput(draft);
    if (day === null) {
      setError("1일부터 31일 사이의 날짜를 입력해 주세요.");
      return;
    }
    if (day !== payday) setTweak("payday", day);
    edit(null);
  };
  const changeType = (type: PaydayType | undefined) => {
    edit(null);
    setTweak("paydayType", type);
  };

  return { type: tweaks.paydayType, value: draft ?? String(payday), error, changeType, edit, commit, reset: () => edit(null) };
}

export type PaydayForm = ReturnType<typeof usePaydayForm>;
