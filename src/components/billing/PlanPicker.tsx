"use client";
import { useId } from "react";
import { BILLING_LABEL, billingCadenceLabel, priceLabel, yearlySavingsLabel } from "@/lib/payments/pricing";
import type { CheckoutBilling } from "@/lib/payments/types";
import styles from "./PlanPicker.module.css";

const PLANS: ReadonlyArray<{ id: CheckoutBilling; sub: string; best: boolean }> = [
  { id: "month", sub: billingCadenceLabel("month"), best: false },
  { id: "year", sub: yearlySavingsLabel(), best: true },
];

interface PlanPickerProps {
  value: CheckoutBilling;
  onChange: (billing: CheckoutBilling) => void;
  disabled?: boolean;
}

/** 월간·연간 선택. 설정(PC)과 업그레이드 시트(모바일)가 함께 쓴다. */
export function PlanPicker({ value, onChange, disabled }: PlanPickerProps) {
  const name = useId();
  return (
    <div className={styles.plans} role="radiogroup" aria-label="결제 주기">
      {PLANS.map((p) => (
        <div key={p.id} className={styles.planOption}>
          <input
            id={`${name}-${p.id}`}
            className={styles.planRadio}
            type="radio"
            name={name}
            value={p.id}
            checked={value === p.id}
            disabled={disabled}
            onChange={() => onChange(p.id)}
          />
          <label htmlFor={`${name}-${p.id}`} className={styles.plan}>
            <span className={styles.planHead}>
              {BILLING_LABEL[p.id]}
              {p.best && <span className={styles.best}>추천</span>}
            </span>
            <span className={styles.planPrice}>{priceLabel(p.id)}</span>
            <span className={styles.planSub}>{p.sub}</span>
          </label>
        </div>
      ))}
    </div>
  );
}
