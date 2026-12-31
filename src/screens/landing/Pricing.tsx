import Link from "next/link";
import { STICKY_LIMIT } from "@/data/plan/sticky-limit";
import { FREE_CATEGORIES } from "@/lib/ledger-automation";
import { FREE_RULES } from "@/lib/ledger-rules";
import { TERMS_PATH } from "@/lib/legal";
import { TRIAL_DAYS, priceLabel } from "@/lib/payments/pricing";
import { SIGNUP_HREF } from "./links";
import styles from "./Pricing.module.css";

// 가격과 한도는 앱이 실제로 쓰는 값에서 읽는다. 결제 규칙의 원문은 이용약관 5·6절이다.
const PLANS = [
  {
    name: "무료",
    price: "₩0",
    unit: "",
    sub: "카드 등록 없이 시작해요",
    list: [
      "가계부 · 일정 · 메모 · 구독 관리",
      `스티커 ${STICKY_LIMIT.free}장`,
      `분류별 예산과 반복 거래 각각 ${FREE_RULES}개`,
      `자동 분류 ${FREE_CATEGORIES}개`,
    ],
  },
  {
    name: "Pro",
    price: priceLabel("month"),
    unit: "/ 월",
    sub: `1년씩 결제하면 ${priceLabel("year")}`,
    list: [
      "무료 플랜의 모든 기능",
      `스티커 ${STICKY_LIMIT.pro}장`,
      "분류별 예산과 반복 거래, 자동 분류 개수 제한 없음",
      "연간 분석과 홈 위젯 편집",
    ],
  },
];

export function Pricing() {
  return (
    <section className="section" id="pricing">
      <div className="section-head center">
        <h2 className="section-title">요금</h2>
        <p className="section-sub">무료로 쓰다가 더 필요할 때 Pro로 바꿔요.</p>
      </div>
      <div className={styles.plans}>
        {PLANS.map((plan) => (
          <div key={plan.name} className={styles.plan}>
            <h3 className={styles.name}>{plan.name}</h3>
            <p className={styles.price}>{plan.price} {plan.unit && <span>{plan.unit}</span>}</p>
            <p className={styles.sub}>{plan.sub}</p>
            <ul className={styles.list}>
              {plan.list.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </div>
        ))}
      </div>
      <p className={styles.note}>
        {TRIAL_DAYS > 0 && `Pro는 카드를 등록하면 처음 ${TRIAL_DAYS}일은 무료이고, 그 뒤 고른 주기마다 자동으로 결제돼요. `}
        해지는 앱 설정에서 언제든 할 수 있어요. 결제한 날부터 7일 안에는 환불을 요청할 수 있어요.{" "}
        <Link href={TERMS_PATH}>결제와 환불 안내</Link>
      </p>
      <p className={styles.action}>
        <Link href={SIGNUP_HREF} className="btn btn-primary btn-xl">무료로 시작하기</Link>
      </p>
    </section>
  );
}
