import type { ReactNode } from "react";
import s from "./LandingPage.module.css";

/** 구역 제목과 설명 한 문단 */
export function SectionHead({ id, title, children }: { id: string; title: ReactNode; children: ReactNode }) {
  return (
    <div className={s.sectionHead}>
      <h2 id={id} className={s.title}>{title}</h2>
      <p className={s.lead}>{children}</p>
    </div>
  );
}
