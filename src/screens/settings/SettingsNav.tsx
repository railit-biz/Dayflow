import { Icon } from "@/components/Icon";
import { Field } from "@/components/ui";
import { filterSettingsSections, type SettingsSectionId } from "./settingsSections";
import styles from "./SettingsNav.module.css";

export interface SettingsNavProps {
  current: SettingsSectionId;
  onSelect: (id: SettingsSectionId) => void;
  query: string;
  onQuery: (query: string) => void;
}

/** 설정 검색과 섹션 목록. */
export function SettingsNav({ current, onSelect, query, onQuery }: SettingsNavProps) {
  const sections = filterSettingsSections(query);
  return (
    <div className={styles.side}>
      <div role="search">
        <Field label="설정 검색" hideLabel leading={<Icon name="search" size={16} />}>
          <input type="search" value={query} onChange={(e) => onQuery(e.target.value)} placeholder="설정 검색…" />
        </Field>
      </div>
      {sections.length === 0 ? (
        <p className={styles.empty} role="status">“{query}” 검색 결과가 없어요</p>
      ) : (
        <nav className={styles.nav} aria-label="설정 섹션">
          {sections.map((section) => (
            <button key={section.id} type="button" className={styles.item}
              aria-current={section.id === current ? "page" : undefined} onClick={() => onSelect(section.id)}>
              {section.label}
            </button>
          ))}
        </nav>
      )}
    </div>
  );
}
