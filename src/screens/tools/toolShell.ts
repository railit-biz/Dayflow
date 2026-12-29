"use client";
import { createContext, useContext } from "react";
import type { AuthStatus } from "@/data/auth";
import type { DataMode } from "@/store/dataMode";

export interface ToolShell {
  /** 로그인했거나 데모를 보는 사람. 사이드바(PC)나 뒤로 버튼(모바일)을 준다. */
  member: boolean;
  /** 모바일 화면. 저장 버튼을 아래에 고정하고 카드를 나눈다. */
  compact: boolean;
}

const ToolShellContext = createContext<ToolShell>({ member: false, compact: false });
export const ToolShellProvider = ToolShellContext.Provider;
export const useToolShell = () => useContext(ToolShellContext);

/** Supabase 세션 쿠키(sb-<프로젝트>-auth-token, 길면 .0/.1)가 있는지. 유효한지는 useAuth 가 확인한다. */
export function hasSessionCookie(cookie: string): boolean {
  return cookie.split(";").some((part) => /^\s*sb-.+-auth-token(\.\d+)?=/.test(part));
}

/**
 * 도구 화면의 틀을 고른다.
 * - guest: 공개 머리줄. 서버 HTML 과 비로그인 방문자가 보는 화면.
 * - pending: 세션 쿠키는 있고 확인 전. 공개 머리줄로 되돌아가 깜박이지 않게 자리만 잡아 둔다.
 * - member: 로그인했거나 데모.
 */
export function toolShellState(status: AuthStatus, mode: DataMode, sessionHint: boolean): "guest" | "pending" | "member" {
  if (mode === "mock" || status === "authed") return "member";
  return status === "unknown" && sessionHint ? "pending" : "guest";
}
