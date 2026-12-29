// 무료·Pro 비교표의 내용. 한도는 실제로 막는 상수에서 읽는다. 여기 숫자를 직접 적지 않는다.
import { STICKY_LIMIT } from "@/data/plan/sticky-limit";
import { FREE_CATEGORIES } from "@/lib/ledger-automation";
import { FREE_RULES } from "@/lib/ledger-rules";
import { FREE_GOALS } from "@/lib/savings";

export interface PlanFeature {
  name: string;
  /** null 이면 무료에는 없는 기능 */
  free: string | null;
  pro: string;
  /** 좁은 표(모바일)의 Pro 칸. null 이면 체크 표시만 */
  proShort: string | null;
}

const count = (name: string, limit: number): PlanFeature => ({
  name, free: `${limit}개`, pro: "개수 제한 없음", proShort: "제한 없음",
});
const proOnly = (name: string, pro: string): PlanFeature => ({ name, free: null, pro, proShort: null });

export const PLAN_FEATURES: readonly PlanFeature[] = [
  { name: "스티커", free: `최대 ${STICKY_LIMIT.free}장`, pro: `최대 ${STICKY_LIMIT.pro}장`, proShort: `최대 ${STICKY_LIMIT.pro}장` },
  count("반복 거래", FREE_RULES),
  count("분류별 예산", FREE_RULES),
  count("자동 분류", FREE_CATEGORIES),
  count("저축 목표", FREE_GOALS),
  proOnly("연간 분석", "월별 수입·지출, 연간 수지 비교"),
  proOnly("분류별 지출 비교", "지출 변화와 절약 가능액"),
  proOnly("정기결제 후보 자세히", "지난 결제일, 연간 예상액"),
  proOnly("홈 위젯 편집", "순서 바꾸기, 숨기기"),
];
