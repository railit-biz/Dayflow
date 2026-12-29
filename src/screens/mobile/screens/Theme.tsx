import { Icon } from "@/components/Icon";
import { Card, Segmented } from "@/components/ui";
import { ACCENT_OPTIONS } from "@/data/lookups";
import { usePreferences } from "@/data/preferences";
import { SubHeader } from "@/screens/mobile/shared/SubHeader";
import type { AccentColor } from "@/types";
import styles from "./Theme.module.css";

const MODE_OPTIONS = [
  { value: "light", label: <><Icon name="sun" size={16} />밝게</> },
  { value: "dark", label: <><Icon name="moon" size={16} />어둡게</> },
] as const;

/**
 * 테마 · 모양 — 실제로 앱에 반영되는 두 가지(다크 모드, 포인트 컬러)만 둔다.
 * usePreferences 에 저장되고, dashboard layout 이 body.dark / --yellow 에 바로 반영한다.
 * (PC 설정 > 화면 과 같은 값)
 */
export const ThemeScreen = ({ onBack }: { onBack: () => void }) => {
  const [tweaks, setTweak] = usePreferences();
  return (
    <div>
      <SubHeader title="테마 · 모양" onBack={onBack} />
      <ThemeOptions
        dark={tweaks.dark}
        accent={tweaks.accent}
        onDark={(dark) => setTweak("dark", dark)}
        onAccent={(accent) => setTweak("accent", accent)}
      />
    </div>
  );
};

export interface ThemeOptionsProps {
  dark: boolean;
  accent: AccentColor;
  onDark: (dark: boolean) => void;
  onAccent: (accent: AccentColor) => void;
}

export function ThemeOptions({ dark, accent, onDark, onAccent }: ThemeOptionsProps) {
  return (
    <div className={styles.wrap}>
      <Card as="section" padding="sm" aria-labelledby="m-theme-mode">
        <h2 id="m-theme-mode" className={styles.title}>화면 모드</h2>
        <Segmented
          aria-labelledby="m-theme-mode"
          className={styles.modes}
          block
          size="lg"
          value={dark ? "dark" : "light"}
          onChange={(mode) => onDark(mode === "dark")}
          options={MODE_OPTIONS}
        />
      </Card>

      <Card as="section" padding="sm" aria-labelledby="m-theme-accent">
        <h2 id="m-theme-accent" className={styles.title}>포인트 컬러</h2>
        <p className={styles.sub}>형광펜·선택 표시 같은 강조 요소에 적용돼요.</p>
        <div className={styles.swatches} role="group" aria-labelledby="m-theme-accent">
          {ACCENT_OPTIONS.map(({ id, c, label }) => (
            <button
              key={id}
              type="button"
              className={styles.swatch}
              aria-pressed={accent === id}
              onClick={() => onAccent(id)}
            >
              <span className={styles.color} style={{ background: c }} aria-hidden="true">
                {accent === id && <Icon name="check" size={18} />}
              </span>
              {label}
            </button>
          ))}
        </div>
      </Card>

      <p className={styles.hint}>바꾼 설정은 바로 저장돼요</p>
    </div>
  );
}
