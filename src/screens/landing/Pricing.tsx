import Link from "next/link";
import { Button } from "@/components/ui";
import { STICKY_LIMIT } from "@/data/plan/sticky-limit";
import { FREE_CATEGORIES } from "@/lib/ledger-automation";
import { FREE_RULES } from "@/lib/ledger-rules";
import { TERMS_PATH } from "@/lib/legal";
import { TRIAL_DAYS, priceLabel } from "@/lib/payments/pricing";
import { CheckList } from "./CheckList";
import { SIGNUP_HREF, SIGNUP_LABEL } from "./links";
import { SectionHead } from "./SectionHead";
import s from "./Pricing.module.css";

// 가격과 한도는 앱이 실제로 쓰는 값에서 읽는다. 결제 규칙의 원문은 이용약관 5·6절이다.
const PLANS = [
  {
    name: "무료",
    price: "₩0",
    unit: "",
    sub: "결제 수단 등록 없이 시작해요",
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
    <section id="pricing" aria-labelledby="pricing-title">
      <SectionHead id="pricing-title" title="요금.">무료로 쓰다가 더 필요할 때 Pro로 바꿔요.</SectionHead>
      <ul className={s.plans}>
        {PLANS.map((plan) => (
          <li key={plan.name} className={s.plan}>
            <h3 className={s.name}>{plan.name}</h3>
            <p className={s.price}>{plan.price}{plan.unit && <span> {plan.unit}</span>}</p>
            <p className={s.sub}>{plan.sub}</p>
            <div className={s.list}><CheckList items={plan.list} /></div>
          </li>
        ))}
      </ul>
      <div className={s.foot}>
        <p className={s.note}>
          {TRIAL_DAYS > 0 && `Pro는 카카오페이를 등록하면 처음 ${TRIAL_DAYS}일은 무료이고, 그 뒤 고른 주기마다 자동으로 결제돼요. `}
          해지는 앱 설정에서 언제든 할 수 있어요. 결제한 날부터 7일 안에는 환불을 요청할 수 있어요.{" "}
          <Link href={TERMS_PATH}>결제와 환불 안내</Link>
        </p>
        <Button href={SIGNUP_HREF} variant="primary" size="lg">{SIGNUP_LABEL}</Button>
      </div>
    </section>
  );
}
