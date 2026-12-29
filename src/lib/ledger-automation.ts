import type { Subscription, Txn, TxnType } from "@/types";
import { dueDate, type LedgerRule } from "./ledger-rules";
import { toLocalYmd } from "./date";

export type CategoryRule = { id: string; kind: TxnType; party: string; category: string };
export const FREE_CATEGORIES = 5;

export function partyName(value?: string) {
  const name = value?.trim().replace(/\s+/g, " ").toLowerCase() ?? "";
  return name.length > 80 || /[*＊○●]/.test(name) || /^(이체|송금|입금|출금|카드|자동이체|기타)$/.test(name) ? "" : name;
}

/** "쇼핑으로 · 식비로 · 생활로". 한글로 끝나지 않으면 "(으)로"를 쓴다. */
export function withRo(word: string) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  if (!(code >= 0 && code < 11172)) return word + "(으)로";
  const final = code % 28;
  return word + (final === 0 || final === 8 ? "로" : "으로");
}

// 카드 내역과 구독 목록에서 표기가 자주 갈리는 이름. 같은 이름의 한글·영문 표기만 둔다.
const SPELLINGS: [RegExp, string][] = [
  [/넷플릭스/g, "netflix"], [/스포티파이/g, "spotify"], [/유튜브/g, "youtube"], [/디즈니/g, "disney"],
  [/티빙/g, "tving"], [/웨이브/g, "wavve"], [/왓챠/g, "watcha"], [/쿠팡/g, "coupang"], [/멜론/g, "melon"],
  [/챗\s*(?:gpt|지피티)/g, "chatgpt"], [/클로드/g, "claude"], [/노션/g, "notion"], [/피그마/g, "figma"],
  [/어도비/g, "adobe"], [/아이클라우드/g, "icloud"], [/애플/g, "apple"], [/구글/g, "google"],
  [/마이크로소프트/g, "microsoft"], [/드롭박스/g, "dropbox"], [/깃허브/g, "github"],
  [/슬랙/g, "slack"], [/캔바/g, "canva"], [/네이버/g, "naver"],
  [/뮤직/g, "music"], [/프리미엄/g, "premium"], [/플러스|\+/g, "plus"],
];

function serviceName(value: string) {
  let name = value.normalize("NFKC").toLowerCase();
  for (const [spelling, common] of SPELLINGS) name = name.replace(spelling, common);
  return name.replace(/[^\p{L}\p{N}]/gu, "");
}

type Registered = { service: string; monthly: number | null };

// 표기만 다른 이름은 금액이 달라도(요금 인상 등) 같은 결제로 본다. 이름이 일부만 겹치면
// "쿠팡"과 "쿠팡 와우"처럼 다른 지출일 수 있어 매월 금액까지 같을 때만 같은 결제로 본다.
// 금액과 날짜만 같은 결제는 우연히 겹칠 수 있어 숨기지 않는다.
function isRegistered(label: string, amount: number, registered: readonly Registered[]) {
  const name = serviceName(label);
  return registered.some(({ service, monthly }) => {
    if (!name || !service) return false;
    if (name === service) return true;
    const [short, long] = name.length < service.length ? [name, service] : [service, name];
    return monthly === amount && short.length > 1 && !/^[a-z\d]{2}$/.test(short) && long.includes(short);
  });
}

const SUBSCRIPTION_HINTS: [RegExp, string][] = [
  [/music|spotify|melon|지니뮤직|벅스/, "음악"],
  [/netflix|youtube|tving|wavve|watcha|disney|라프텔|coupang(?:플레이|play)/, "엔터테인먼트"],
  [/icloud|dropbox|onedrive|googleone|구글원|google원|마이박스|mybox|클라우드/, "클라우드"],
  [/chatgpt|openai|claude|notion|figma|adobe|github|microsoft|slack|canva/, "업무 도구"],
  [/coupang|컬리|naverplus/, "쇼핑"],
  [/밀리의서재|리디|ridi|교보문고|윌라|예스24|yes24/, "독서"],
  [/헬스|필라테스|요가|피트니스|fitness|수영/, "건강"],
];
const SUBSCRIPTION_BY_TXN = new Map([["쇼핑", "쇼핑"], ["건강", "건강"], ["도서", "독서"], ["여가", "엔터테인먼트"]]);

/** 정기결제 후보를 구독으로 등록할 때 쓸 구독 분류. 이름으로 먼저 고르고 모르면 거래 분류를 따른다. */
export function subscriptionCategory(label: string, txnCategory?: string) {
  const name = serviceName(label);
  return SUBSCRIPTION_HINTS.find(([hint]) => hint.test(name))?.[1]
    ?? SUBSCRIPTION_BY_TXN.get(txnCategory ?? "") ?? "기타";
}

export function categoryKey(type: TxnType, party?: string) {
  const name = partyName(party);
  return name ? type + ":" + name : "";
}

function monthNumber(date: string) {
  return Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7));
}

// 한 달에 여러 번 결제한 가맹점이나 중간에 건너뛴 달은 추천에서 제외한다.
export function detectPayments(rows: readonly Txn[], today: string,
  rules: readonly LedgerRule[], subscriptions: readonly Subscription[]) {
  const taken = new Set([
    ...rules.filter((r) => r.kind === "out").map((r) => partyName(r.label)),
    ...subscriptions.map((s) => partyName(s.name)),
  ]);
  const registered: Registered[] = [
    ...rules.filter((r) => r.kind === "out").map((r) => ({ service: serviceName(r.label), monthly: r.amount })),
    ...subscriptions.map((s) => ({ service: serviceName(s.name), monthly: s.cycle === "월" ? s.price : null })),
  ];
  const groups = new Map<string, Txn[]>();
  const now = monthNumber(today);
  for (const row of rows) {
    if (row.type !== "out" || row.amount >= 0 || row.date > today || now - monthNumber(row.date) > 3 || row.cat === "이체") continue;
    const name = partyName(row.label);
    if (!name || taken.has(name) || (row.counterparty && !partyName(row.counterparty))) continue;
    const group = groups.get(name) ?? [];
    group.push(row);
    groups.set(name, group);
  }
  return Array.from(groups.values()).flatMap((group) => {
    if (group.length < 3) return [];
    group.sort((a, b) => b.date.localeCompare(a.date));
    const latest = group[0];
    const month = monthNumber(latest.date);
    const recent = group.filter((r) => monthNumber(r.date) >= month - 2);
    if (recent.length !== 3 || recent.some((r, i) => monthNumber(r.date) !== month - i ||
      r.amount !== latest.amount || partyName(r.counterparty) !== partyName(latest.counterparty))) return [];
    const days = recent.map((r) => Number(r.date.slice(8)));
    if (Math.max(...days) - Math.min(...days) > 3) return [];
    const day = recent.every((r) => dueDate(r.date, 31) === r.date) ? 31 : days.sort((a, b) => a - b)[1];
    if (month < now && dueDate(today, day) < today) return [];
    if (isRegistered(latest.label, -latest.amount, registered)) return [];
    const [year, monthIndex] = latest.date.split("-").map(Number);
    const nextMonth = toLocalYmd(new Date(year, monthIndex, 1));
    return [{ label: latest.label.trim(), amount: -latest.amount, category: latest.cat || "기타",
      day, dates: recent.map((r) => r.date), nextMonth }];
  }).sort((a, b) => b.amount - a.amount);
}
