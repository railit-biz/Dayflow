"use client";
import type { ReactNode } from "react";
import { Icon } from "@/components/Icon";
import { Button, IconButton, Notice, PageHeader } from "@/components/ui";
import { useToolShell } from "./toolShell";
import styles from "./ImageTools.module.css";

const TOOLS = {
  crop: { title: "이미지 자르기", other: { href: "/tools/pdf", label: "이미지 → PDF", icon: "pdf" } },
  pdf: { title: "이미지를 PDF로", other: { href: "/tools/crop", label: "이미지 자르기", icon: "crop" } },
} as const;

export type ToolKind = keyof typeof TOOLS;

export interface ToolPageProps {
  tool: ToolKind;
  /** 제목 아래 한 줄. 모바일 편집 화면은 FileRow 로 따로 보여서 그리지 않는다. */
  sub?: ReactNode;
  /** 모바일에서도 sub 를 보인다(처음 화면). */
  subOnCompact?: boolean;
  /** PC 머리의 버튼. 모바일에서는 그리지 않는다. */
  actions?: ReactNode;
  children?: ReactNode;
}

/** 도구 화면의 여백과 머리. 로그인한 모바일은 공개 머리줄 대신 뒤로 버튼을 둔다. */
export function ToolPage({ tool, sub, subOnCompact = false, actions, children }: ToolPageProps) {
  const { member, compact } = useToolShell();
  const { title, other } = TOOLS[tool];
  const line = !compact || subOnCompact ? sub : undefined;
  return (
    <div className={`${styles.page} ${compact ? styles.compact : ""} ${compact && member ? styles.safeTop : ""}`}>
      {compact && member ? (
        <header className={styles.subHead}>
          <IconButton href="/dashboard?mobile=menu" aria-label="뒤로">
            <Icon name="chevronLeft" size={20} />
          </IconButton>
          <h1>{title}</h1>
          <Button href={other.href} variant="ghost">
            <Icon name={other.icon} size={16} />{other.label}
          </Button>
          {line && <p>{line}</p>}
        </header>
      ) : (
        <PageHeader title={title} sub={line} subPlacement="below" actions={compact ? undefined : actions} />
      )}
      {children}
    </div>
  );
}

/** 모바일 편집 화면의 파일 정보와 파일 버튼 */
export function FileRow({ name, meta, actions }: { name?: string; meta: string; actions: ReactNode }) {
  return (
    <div className={styles.fileRow}>
      <p>
        {name && <b>{name}</b>}
        <span>{meta}</span>
      </p>
      {actions}
    </div>
  );
}

export function ToolError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <Notice role="alert" tone="alert" icon={<Icon name="alert" size={18} />} className={styles.error}>
      {message}
    </Notice>
  );
}

/** 모바일 화면 아래에 늘 보이는 저장 줄 */
export function ActionBar({ children }: { children: ReactNode }) {
  return <div className={styles.actionBar}>{children}</div>;
}
