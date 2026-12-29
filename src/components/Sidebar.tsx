"use client";
// PC 사이드바. SidebarView 는 props 만 그리고, Sidebar 가 계정·요금제를 읽어 넘긴다.
import Link from "next/link";
import { useId } from "react";
import { Brand } from "@/components/Brand";
import { EnvBadge } from "@/components/EnvBadge";
import { Icon } from "@/components/Icon";
import { Avatar, IconButton } from "@/components/ui";
import { useSidebarAccount } from "@/hooks/useSidebarAccount";
import { IMAGE_TOOLS_PUBLIC } from "@/lib/feature-flags";
import { navKeyToHref, type NavKey } from "@/lib/nav";
import s from "./Sidebar.module.css";

interface NavItem {
  key: NavKey;
  icon: string;
  label: string;
}

interface NavGroup {
  id: string;
  /** 없으면 그룹 제목 없이 항목만 (홈) */
  label?: string;
  items: NavItem[];
}

// 환경설정은 하단 사용자 행의 버튼으로 들어간다 (내비 항목 아님).
const NAV_GROUPS: readonly NavGroup[] = [
  { id: "home", items: [{ key: "home", icon: "home", label: "홈" }] },
  {
    id: "money",
    label: "머니",
    items: [
      { key: "txns", icon: "receipt", label: "거래" },
      { key: "subs", icon: "repeat", label: "정기구독" },
    ],
  },
  {
    id: "daily",
    label: "일상",
    items: [
      { key: "calendar", icon: "cal", label: "캘린더" },
      { key: "memo", icon: "note", label: "메모" },
    ],
  },
  {
    id: "tools",
    label: "도구",
    items: [
      { key: "salary", icon: "coin", label: "연봉 계산기" },
      { key: "loan", icon: "calculator", label: "대출 이자 계산기" },
      ...(IMAGE_TOOLS_PUBLIC
        ? [
            { key: "crop", icon: "crop", label: "이미지 자르기" } as const,
            { key: "pdf", icon: "pdf", label: "이미지 → PDF" } as const,
          ]
        : []),
    ],
  },
];

const SETTINGS_HREF = navKeyToHref("settings");
/** 설정 화면의 "계정 · 결제" 탭 (SettingsPage 의 ?tab= 쿼리) */
const PLAN_HREF = `${SETTINGS_HREF}?tab=account`;

export interface SidebarViewProps {
  /** 현재 화면의 내비 키 (lib/nav 의 pathToNavKey). 없으면 null. */
  active: NavKey | null;
  name: string;
  avatarUrl?: string | null;
  /** 이름 아래 한 줄 ("무료 플랜") */
  planLabel: string;
  /** Pro 안내 카드의 설명. 무료 사용자라고 확인됐을 때만 준다. 없으면 카드를 그리지 않는다. */
  offer?: string | null;
  /** 로그인한 사용자에게만 준다. 없으면 로그아웃 버튼을 그리지 않는다. */
  onSignOut?: () => void;
}

export function SidebarView({ active, name, avatarUrl, planLabel, offer, onSignOut }: SidebarViewProps) {
  const groupIdBase = useId();
  return (
    <aside className={s.sidebar}>
      <Brand href={navKeyToHref("home")} label={null} className={s.brand}>
        <EnvBadge />
      </Brand>

      <nav aria-label="주 메뉴" className={s.nav}>
        {NAV_GROUPS.map((g) => {
          const labelId = g.label ? `${groupIdBase}-${g.id}` : undefined;
          return (
            <div key={g.id} className={s.navGroup}>
              {g.label && (
                <p id={labelId} className={s.groupLabel}>
                  {g.label}
                </p>
              )}
              <ul className={s.navList} aria-labelledby={labelId}>
                {g.items.map((it) => (
                  <li key={it.key}>
                    <Link
                      href={navKeyToHref(it.key)}
                      className={s.navItem}
                      aria-current={active === it.key ? "page" : undefined}
                    >
                      <Icon name={it.icon} size={18} />
                      <span className={s.navLabel}>{it.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className={s.foot}>
        {offer && (
          <Link href={PLAN_HREF} className={s.proCard}>
            <span className={s.proTitle}>Dayflow Pro</span>
            <span className={s.proSub}>{offer}</span>
            <Icon name="chevronRight" size={16} className={s.proChevron} />
          </Link>
        )}

        <div className={s.user}>
          <Avatar name={name} src={avatarUrl} />
          <span className={s.userMeta}>
            <span className={s.userName}>{name}</span>
            <span className={s.userPlan}>{planLabel}</span>
          </span>
          <IconButton
            href={SETTINGS_HREF}
            size="sm"
            variant="ghost"
            aria-label="환경설정"
            title="환경설정"
            aria-current={active === "settings" ? "page" : undefined}
            className={s.footButton}
          >
            <Icon name="settings" size={18} />
          </IconButton>
          {onSignOut && (
            <IconButton
              size="sm"
              variant="ghost"
              aria-label="로그아웃"
              title="로그아웃"
              onClick={onSignOut}
              className={s.footButton}
            >
              <Icon name="logout" size={18} />
            </IconButton>
          )}
        </div>
      </div>
    </aside>
  );
}

export interface SidebarProps {
  active: NavKey | null;
}

export function Sidebar({ active }: SidebarProps) {
  return <SidebarView active={active} {...useSidebarAccount()} />;
}
