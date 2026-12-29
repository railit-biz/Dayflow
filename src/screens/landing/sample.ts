// 랜딩 예시 화면의 숫자. 첫 화면·체험·미리보기가 모두 여기만 읽어서 금액이 서로 어긋나지 않는다.
// 남은 돈·비율·막대 길이는 적지 않고 앱과 같은 방식으로 계산한다. 실제 사용자 수치가 아니다.
import { budgetUsage } from "@/lib/budget-status";
import { monthProgress } from "@/lib/month-progress";
import type { AmountType } from "@/lib/format";

/** 예시의 "오늘". 2026년 12월 23일 수요일 */
export const SAMPLE_TODAY = "2026-12-23";
const [year, month, day] = SAMPLE_TODAY.split("-").map(Number);

const income = 4_132_000;
const expense = 1_601_100;
/** 이번 달 급여 = 예산 */
const budget = 3_650_000;
/** 월급일(1월 10일) 전까지 나갈 구독료 */
const reserved = 106_490;
const daysToPayday = 18;
const usage = budgetUsage(expense, budget);

export const SAMPLE_MONTH = {
  month,
  txnCount: 30,
  income,
  expense,
  left: income - expense,
  budget,
  remaining: usage.remaining,
  usedPercent: usage.percent,
  monthPercent: monthProgress(new Date(year, month - 1, day)),
  daysToPayday,
  reserved,
  perDay: Math.floor((usage.remaining - reserved) / daysToPayday),
} as const;

/** 지출이 많은 분류 5개. 나머지 분류가 더 있어서 합은 지출보다 작다. */
export const SAMPLE_CATEGORIES = [
  { name: "주거", amount: 850_000 },
  { name: "쇼핑", amount: 195_800 },
  { name: "식비", amount: 194_100 },
  { name: "외식", amount: 92_600 },
  { name: "건강", amount: 89_000 },
] as const;

export interface SampleTxn {
  date: string;
  label: string;
  note?: string;
  category: string;
  amount: number;
  type: AmountType;
  /** 휴대폰 폭의 짧은 목록에도 넣는다 */
  brief?: boolean;
}

export const SAMPLE_TXNS: readonly SampleTxn[] = [
  { date: "2026-12-23", label: "샐러디", note: "점심", category: "식비", amount: 11_500, type: "out", brief: true },
  { date: "2026-12-23", label: "스타벅스 강남R점", note: "아침", category: "카페", amount: 5_900, type: "out", brief: true },
  { date: "2026-12-22", label: "배달의민족", note: "저녁", category: "외식", amount: 23_800, type: "out", brief: true },
  { date: "2026-12-22", label: "쿠우쿠우", note: "점심", category: "외식", amount: 15_600, type: "out" },
  { date: "2026-12-21", label: "이마트", note: "주말 장보기", category: "식비", amount: 62_400, type: "out" },
  { date: "2026-12-20", label: "올리브영", category: "쇼핑", amount: 38_900, type: "out" },
  { date: "2026-12-15", label: "프리랜서 수익", note: "디자인 프로젝트", category: "부수입", amount: 450_000, type: "in", brief: true },
  { date: "2026-12-10", label: "월급 입금", note: "(주)디자인하우스", category: "급여", amount: budget, type: "in", brief: true },
];

export const SAMPLE_UPCOMING = [
  { date: "2026-12-23", kind: "결제", title: "iCloud+ 200GB", amount: 3_300 },
  { date: "2026-12-24", kind: "일정", title: "디자인 리뷰", time: "14:00" },
  { date: "2026-12-25", kind: "결제", title: "Netflix", amount: 17_000 },
] as const;

export const SAMPLE_STICKIES = [
  { color: "yellow", title: "오늘의 목표", lines: ["디자인 시안 마무리하고", "팀에 공유하기 — 6시 전!"] },
  { color: "pink", title: "감사 메모", lines: ["민수씨가 도와준 거", "잊지 말고 답례하기.", "커피 한 잔 어때?"] },
  { color: "blue", title: "내일 회의 준비", lines: ["· 디자인 시안 3개", "· 카피 초안 정리", "· 일정표 출력"] },
] as const;
