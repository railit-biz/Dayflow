import { Icon } from "@/components/Icon";
import { cx } from "@/components/ui/cx";
import s from "./LandingPage.module.css";

/** 체크 표시가 붙은 짧은 목록. inline 은 버튼 아래처럼 옆으로 늘어놓는다. */
export function CheckList({ items, inline = false }: { items: readonly string[]; inline?: boolean }) {
  return (
    <ul className={cx(s.checks, inline && s.checksInline)}>
      {items.map((item) => (
        <li key={item}><Icon name="check" size={16} />{item}</li>
      ))}
    </ul>
  );
}
