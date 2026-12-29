import { Switch } from "@/components/ui";

export interface ToggleSwitchProps {
  on: boolean;
  /** 없으면 보여주기 전용(준비중 행) — 눌러도 아무 값도 바뀌지 않는다 */
  onChange?: (next: boolean) => void;
  /** 화면 낭독기용 이름. 행 라벨과 같은 문구를 준다 */
  label: string;
}

/** @deprecated 공용 Switch 를 쓴다. 설정 화면이 모두 옮겨 가면 지운다. */
export function ToggleSwitch({ on, onChange, label }: ToggleSwitchProps) {
  return <Switch checked={on} onChange={onChange} aria-label={label} />;
}
