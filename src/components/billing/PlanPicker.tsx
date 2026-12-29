"use client";
import { useId } from "react";
import { Badge } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { BILLING_LABEL, billingCadenceLabel, priceLabel, yearlySavingsLabel } from "@/lib/payments/pricing";
import type { CheckoutBilling } from "@/lib/payments/types";
import styles from "./PlanPicker.module.css";

const PLANS: ReadonlyArray<{ id: CheckoutBilling; sub: string; best: boolean }> = [
  { id: "month", sub: billingCadenceLabel("month"), best: false },
  { id: "year", sub: yearlySavingsLabel(), best: true },
];

export interface PlanPickerProps {
  value: CheckoutBilling;
  onChange: (billing: CheckoutBilling) => void;
  disabled?: boolean;
  /** cards: 두 칸(기본, 모바일 시트) · rows: 한 줄에 하나(PC 설정) */
  layout?: "cards" | "rows";
}

/** 월간·연간 선택. 설정(PC)과 업그레이드 시트(모바일)가 함께 쓴다. */
export function PlanPicker({ value, onChange, disabled, layout = "cards" }: PlanPickerProps) {
  const name = useId();
  const rows = layout === "rows";
  return (
    <div className={rows ? styles.rows : styles.cards} role="radiogroup" aria-label="결제 주기">
      {PLANS.map((p) => (
        <label key={p.id} htmlFor={`${name}-${p.id}`}
          className={cx(styles.plan, rows ? styles.row : styles.card, disabled && styles.disabled)}>
          <input
            id={`${name}-${p.id}`}
            className={styles.radio}
            type="radio"
            name={name}
            value={p.id}
            checked={value === p.id}
            disabled={disabled}
            onChange={() => onChange(p.id)}
          />
          <span className={styles.head}>
            {BILLING_LABEL[p.id]} {p.best && <Badge tone="highlight">추천</Badge>}
          </span>
          <span className={styles.price}>{priceLabel(p.id)}</span>
          <span className={styles.sub}>{p.sub}</span>
        </label>
      ))}
    </div>
  );
}
