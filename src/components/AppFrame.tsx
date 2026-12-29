"use client";
// PC 2단 틀 — 사이드바 칸 + 본문 칸, 본문 바로가기. 상태를 읽지 않는다.
import type { MouseEvent, ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import s from "./AppFrame.module.css";

export interface AppFrameProps {
  /** 왼쪽 칸 (<Sidebar />). 없으면 본문이 화면 폭을 다 쓴다(공개 도구의 머리줄은 top 에 둔다). */
  sidebar?: ReactNode;
  /** 본문 칸 맨 위 띠 (데모 배너 등). 사이드바 높이를 밀어내지 않도록 본문 칸 안에 둔다. */
  top?: ReactNode;
  /** 본문 (<main id={MAIN_ID}>) */
  children?: ReactNode;
}

/** 본문 <main> 의 id. 본문 바로가기가 이 요소로 포커스를 옮긴다. */
export const MAIN_ID = "main-content";

// 주소에 #main-content 를 남기지 않고 포커스만 옮긴다. tabindex 는 포커스를 받는 동안만 둔다.
// 계속 두면 본문의 빈 곳을 눌렀을 때도 main 이 포커스를 가져간다.
function skipToMain(event: MouseEvent<HTMLAnchorElement>) {
  const main = document.getElementById(MAIN_ID);
  if (!main) return;
  event.preventDefault();
  main.tabIndex = -1;
  main.addEventListener("blur", () => main.removeAttribute("tabindex"), { once: true });
  main.focus();
}

/**
 * 사이드바가 있다가 없어져도(또는 그 반대) 본문은 같은 자리라 다시 마운트되지 않는다.
 * 이미지 도구처럼 로그인 확인 뒤 사이드바로 바뀌는 화면에서 편집 중인 내용이 남는다.
 */
export function AppFrame({ sidebar, top, children }: AppFrameProps) {
  return (
    <div className={cx(s.frame, !sidebar && s.bare)}>
      <a href={`#${MAIN_ID}`} className={s.skipLink} onClick={skipToMain}>
        본문으로 바로가기
      </a>
      {sidebar}
      <div className={s.column}>
        {top}
        {children}
      </div>
    </div>
  );
}
