import { Icon } from "@/components/Icon";
import { cx } from "./cx";
import styles from "./DoneMark.module.css";

/** 끝난 일을 알리는 48px 형광 원 안의 체크. 장식이라 결과는 옆의 제목으로 전한다. */
export function DoneMark({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cx(styles.mark, className)}>
      <Icon name="check" size={24} />
    </span>
  );
}
