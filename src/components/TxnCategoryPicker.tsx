import { Chip } from "@/components/ui";
import { Icon } from "./Icon";
import { cx } from "./ui/cx";
import styles from "./TxnCategoryPicker.module.css";

/** 분류마다 쓰는 그림. 목록에 없는 예전 분류는 이름표로 둔다. */
const CATEGORY_ICONS: Readonly<Record<string, string>> = {
  식비: "meal", 외식: "bowl", 카페: "coffee", 주거: "home", 교통: "bus", 유류비: "fuel",
  쇼핑: "bag", 여가: "ticket", 건강: "heart", 구독: "repeat", 이체: "transfer", 기타: "more",
  월급: "wallet", 보너스: "gift", 부수입: "coin", 환급: "reset",
};

export interface TxnCategoryPickerProps {
  /** 이름표 글자의 id */
  labelledBy: string;
  cats: readonly string[];
  value: string;
  onChange: (cat: string) => void;
  disabled?: boolean;
}

/** 거래 분류 고르기. PC 창과 모바일 시트가 같은 그림 타일을 쓴다. */
export function TxnCategoryPicker({ labelledBy, cats, value, onChange, disabled }: TxnCategoryPickerProps) {
  return (
    <div className={styles.grid} role="group" aria-labelledby={labelledBy}>
      {cats.map((name) => (
        <Chip
          key={name}
          selected={value === name}
          // 기본 목록에 없는 예전 분류는 이름이 길 수 있다.
          className={cx(styles.tile, name.length > 4 && styles.wide)}
          disabled={disabled}
          onClick={() => onChange(name)}
        >
          <Icon name={CATEGORY_ICONS[name] ?? "tag"} size={22} />
          <span className={styles.name}>{name}</span>
        </Chip>
      ))}
    </div>
  );
}
