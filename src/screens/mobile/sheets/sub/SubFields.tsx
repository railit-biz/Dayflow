import type { FormEvent } from "react";
import { Chip, Field, Segmented } from "@/components/ui";
import { cx } from "@/components/ui/cx";
import { subscriptionCategoryOptions } from "@/data/subscriptions";
import type { SubCycle, SubStatus } from "@/types";
import { SUB_PRESETS, type SubPreset } from "./subForm";
import fields from "../fields.module.css";
import f from "../forms.module.css";

const CYCLE_OPTIONS = [
  { value: "월", label: "매월" },
  { value: "년", label: "매년" },
] as const;

const STATUS_OPTIONS = [
  { value: "active", label: "사용 중" },
  { value: "paused", label: "일시정지" },
] as const;

const upTo = (count: number) => Array.from({ length: count }, (_, i) => i + 1);

/** useSubscriptionBilling 이 돌려주는 값과 같은 모양이다. */
export interface SubBillingValues {
  cycle: SubCycle;
  setCycle: (cycle: SubCycle) => void;
  month: number;
  setMonth: (month: number) => void;
  day: number;
  setDay: (day: number) => void;
  /** 고를 수 있는 마지막 날 */
  limit: number;
  hint?: string;
}

export interface SubFieldsProps {
  id: string;
  isEdit: boolean;
  name: string;
  setName: (value: string) => void;
  nameError: string;
  price: string;
  setPrice: (value: string) => void;
  priceError: string;
  billing: SubBillingValues;
  cat: string;
  setCat: (cat: string) => void;
  status: SubStatus;
  setStatus: (status: SubStatus) => void;
  applyPreset: (preset: SubPreset) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export function SubFields({
  id, isEdit, name, setName, nameError, price, setPrice, priceError,
  billing, cat, setCat, status, setStatus, applyPreset, onSubmit,
}: SubFieldsProps) {
  const yearly = billing.cycle === "년";
  return (
    <form id={id} className={f.form} onSubmit={onSubmit} noValidate>
      {!isEdit && (
        <>
          <div className={f.group} role="group" aria-labelledby={`${id}-preset`}>
            <span id={`${id}-preset`} className={f.groupLabel}>자주 쓰는 서비스</span>
            <div className={cx(fields.wrapChips, fields.quiet)}>
              {SUB_PRESETS.map((preset) => (
                <Chip key={preset.name} onClick={() => applyPreset(preset)}>{preset.name}</Chip>
              ))}
            </div>
          </div>
        </>
      )}

      <Segmented
        size="lg"
        aria-label="결제 주기"
        block
        value={billing.cycle}
        onChange={billing.setCycle}
        options={CYCLE_OPTIONS}
      />

      <div className={cx(fields.rows, fields.wideRows)}>
        <Field label="서비스 이름" labelPosition="inside" labelWidth={88} error={nameError}>
          <input
            value={name}
            enterKeyHint="next"
            placeholder="예: 넷플릭스"
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field
          label={yearly ? "1년 결제 금액" : "한 달 결제 금액"}
          labelPosition="inside"
          labelWidth={88}
          size="lg"
          className={cx(f.amount, fields.money)}
          error={priceError}
          leading={<span className={f.sign} aria-hidden="true">₩</span>}
        >
          <input
            inputMode="numeric"
            autoComplete="off"
            enterKeyHint="done"
            placeholder="0"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </Field>
        {yearly && (
          <Field label="결제 월" labelPosition="inside" labelWidth={88}>
            <select value={billing.month} onChange={(e) => billing.setMonth(Number(e.target.value))}>
              {upTo(12).map((n) => <option key={n} value={n}>{n}월</option>)}
            </select>
          </Field>
        )}
        <Field label="결제일" labelPosition="inside" labelWidth={88} hint={billing.hint}>
          <select value={billing.day} onChange={(e) => billing.setDay(Number(e.target.value))}>
            {upTo(billing.limit).map((n) => <option key={n} value={n}>{yearly ? `${n}일` : `매월 ${n}일`}</option>)}
          </select>
        </Field>
      </div>

      <div className={f.group} role="group" aria-labelledby={`${id}-cat`}>
        <span id={`${id}-cat`} className={f.groupLabel}>분류</span>
        <div className={cx(fields.wrapChips, fields.quiet)}>
          {subscriptionCategoryOptions(cat).map((option) => (
            <Chip key={option.id} selected={cat === option.id} onClick={() => setCat(option.id)}>
              <span className={fields.ellipsis}>{option.label}</span>
            </Chip>
          ))}
        </div>
      </div>

      {isEdit && (
        <div className={f.group}>
          <span id={`${id}-status`} className={f.groupLabel}>상태</span>
          <Segmented
            size="lg"
            aria-labelledby={`${id}-status`}
            block
            value={status}
            onChange={setStatus}
            options={STATUS_OPTIONS}
          />
          {status === "paused" && (
            <p className={f.hint}>월 구독료 합계에서 빠지고 목록에는 남아 있어요.</p>
          )}
        </div>
      )}
    </form>
  );
}
