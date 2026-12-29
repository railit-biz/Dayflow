// 불러오는 중 — 첫 화면(로고 + 뼈대) / 본문 자리 뼈대.
import { Brand } from "@/components/Brand";
import accessibility from "@/components/ui/visuallyHidden.module.css";
import s from "./Loading.module.css";

export function LoadingScreen() {
  return (
    <div className={s.splash} role="status">
      <span className={accessibility.visuallyHidden}>불러오는 중이에요</span>
      <div aria-hidden="true">
        <Brand />
      </div>
      <div className={s.splashBones} aria-hidden="true">
        <span className={s.bone} />
        <span className={s.bone} />
        <span className={`${s.bone} ${s.boneShort}`} />
      </div>
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div className={s.pageSkeleton} role="status">
      <span className={accessibility.visuallyHidden}>불러오는 중이에요</span>
      <div className={s.pageSkeletonBody} aria-hidden="true">
        <span className={`${s.bone} ${s.boneTitle}`} />
        <div className={s.boneRow}>
          <span className={`${s.bone} ${s.boneCard} ${s.boneWide}`} />
          <span className={`${s.bone} ${s.boneCard}`} />
        </div>
        <span className={`${s.bone} ${s.bonePanel}`} />
      </div>
    </div>
  );
}
