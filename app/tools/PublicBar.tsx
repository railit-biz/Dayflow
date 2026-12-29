import Link from "next/link";
import { Brand } from "@/components/Brand";
import type { NavKey } from "@/lib/nav";
import styles from "./layout.module.css";

const TOOLS = [
  { key: "crop", href: "/tools/crop", label: "이미지 자르기" },
  { key: "pdf", href: "/tools/pdf", label: "이미지 → PDF" },
] as const;

/** 로그인하지 않은 방문자의 머리줄 — 로고, 두 도구, 앱 소개 */
export function PublicBar({ active }: { active: NavKey | null }) {
  return (
    <header className={styles.bar}>
      <Brand href="/" />
      <nav className={styles.nav} aria-label="이미지 도구">
        {TOOLS.map((tool) => (
          <Link key={tool.key} href={tool.href} aria-current={active === tool.key ? "page" : undefined}>
            {tool.label}
          </Link>
        ))}
      </nav>
      <Link href="/" className={styles.cta}>
        전체 앱 둘러보기 →
      </Link>
    </header>
  );
}
