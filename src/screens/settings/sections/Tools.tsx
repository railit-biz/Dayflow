import { Icon } from "@/components/Icon";
import { Notice } from "@/components/ui";
import { POMODORO_MINUTES } from "@/screens/home/timers/usePomodoro";
import { ComingSoonCard } from "../ComingSoonCard";
import { toolsSoon } from "../comingSoonItems";
import styles from "./sections.module.css";

// 타이머·스티커 기본값은 아직 저장하는 곳이 없어 모두 준비중이다.
export const ToolsSection = () => (
  <>
    <Notice role="note" icon={<Icon name="timer" size={18} />}>
      도구 설정은 아직 모두 준비중이에요.{" "}
      <span className={styles.muted}>
        지금 타이머는 집중 {POMODORO_MINUTES.focus}분, 휴식 {POMODORO_MINUTES.break}분으로 돌아가요.
      </span>
    </Notice>
    <ComingSoonCard groups={toolsSoon(POMODORO_MINUTES)} />
  </>
);
