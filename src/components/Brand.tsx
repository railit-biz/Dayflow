import Link from "next/link";
import type { ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import s from "./Brand.module.css";

/** 로고의 D 마크. 오른쪽 아래 점은 설정의 포인트 컬러를 따라간다. */
export function BrandMark() {
  return <span className={s.mark} aria-hidden="true">D</span>;
}

export interface BrandProps {
  /** 주면 링크가 된다. */
  href?: string;
  /** 링크 이름. 기본 "Dayflow 처음으로". null 이면 보이는 글자가 이름이 된다. */
  label?: string | null;
  className?: string;
  /** 이름 오른쪽 (EnvBadge 등) */
  children?: ReactNode;
}

/** D 마크 + 이름. 사이드바·로딩·인증·도구·랜딩이 함께 쓴다. */
export function Brand({ href, label = "Dayflow 처음으로", className, children }: BrandProps) {
  const content = (
    <>
      <BrandMark />
      <span className={s.name}>Dayflow</span>
      {children}
    </>
  );
  return href === undefined
    ? <span className={cx(s.brand, className)}>{content}</span>
    : <Link href={href} aria-label={label ?? undefined} className={cx(s.brand, s.link, className)}>{content}</Link>;
}
