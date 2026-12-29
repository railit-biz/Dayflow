import { Field } from "@/components/ui";
import { SettingRow } from "../SettingRow";
import { SettingsCard } from "../SettingsCard";
import type { PaydayForm, PaydayType } from "./usePaydayForm";

export const PaydayCard = ({ type, value, error, changeType, edit, commit, reset }: PaydayForm) => (
  <SettingsCard heading="급여">
    <SettingRow label="월급일" sub="홈의 월급일 D-day와 하루에 쓸 수 있는 금액을 이 날짜로 계산해요" controlWidth={240}>
      <Field label="월급일" hideLabel>
        <select value={type ?? ""} onChange={(e) => changeType(e.target.value === "" ? undefined : (e.target.value as PaydayType))}>
          <option value="">급여 입금 기록으로 추정</option>
          <option value="fixed">매월 고정일</option>
          <option value="lastDay">매월 말일</option>
          <option value="firstDay">매월 1일</option>
        </select>
      </Field>
    </SettingRow>
    {type === "fixed" && (
      <SettingRow label="고정 월급일" sub="그 달에 없는 날이면 말일로 계산해요" controlWidth={240}>
        <Field label="고정 월급일 (일)" hideLabel trailing="일" error={error}>
          <input
            type="text"
            inputMode="numeric"
            value={value}
            onBlur={commit}
            onChange={(e) => edit(e.target.value)}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "Enter") {
                event.preventDefault();
                commit();
              } else if (event.key === "Escape") {
                reset();
              }
            }}
          />
        </Field>
      </SettingRow>
    )}
  </SettingsCard>
);
