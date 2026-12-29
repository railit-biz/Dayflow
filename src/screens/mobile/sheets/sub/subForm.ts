import type { SubStatus, Subscription } from "@/types";

/** 이름·금액·분류를 한 번에 채우는 바로가기. 금액은 고칠 수 있다. */
export interface SubPreset {
  name: string;
  price: number;
  cat: string;
}

export const SUB_PRESETS: readonly SubPreset[] = [
  { name: "넷플릭스", price: 17000, cat: "엔터테인먼트" },
  { name: "유튜브 프리미엄", price: 14900, cat: "엔터테인먼트" },
  { name: "스포티파이", price: 11990, cat: "음악" },
  { name: "ChatGPT Plus", price: 29000, cat: "업무 도구" },
  { name: "노션", price: 12000, cat: "업무 도구" },
  { name: "iCloud+", price: 4400, cat: "클라우드" },
  { name: "쿠팡 와우", price: 7890, cat: "쇼핑" },
];

export interface SubValues extends Pick<Subscription, "name" | "price" | "cycle" | "day" | "next" | "cat"> {
  status: SubStatus;
}

/** 저장할 값. 이름·분류를 바꾸면 머리글자·색은 새 값에서 다시 정해지게 비운다. */
export function subDraft(values: SubValues, editing?: Subscription): Partial<Subscription> {
  const name = values.name.trim();
  return {
    ...editing,
    ...values,
    name,
    initial: editing?.name === name ? editing.initial : undefined,
    color: editing?.cat === values.cat ? editing.color : undefined,
  };
}
