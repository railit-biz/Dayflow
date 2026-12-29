"use client";

import Link from "next/link";
import { Brand } from "@/components/Brand";
import { EnvBadge } from "@/components/EnvBadge";
import { Icon } from "@/components/Icon";
import { Button, IconButton } from "@/components/ui";
import { LOGIN_HREF, NAV_LINKS, SIGNUP_HREF, SIGNUP_LABEL } from "./links";
import { useLandingMenu } from "./useLandingMenu";
import s from "./LandingNav.module.css";

const scrollToTop = () => {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
};

/** 랜딩 머리. 981px 부터 메뉴를 펼쳐 두고, 그보다 좁으면 메뉴 버튼으로 연다. */
export function LandingNav() {
  const { open, close, toggle, toggleRef } = useLandingMenu();
  return (
    <header className={s.header}>
      <div className={s.bar}>
        <button
          type="button"
          className={s.brand}
          aria-label="Dayflow 처음으로"
          onClick={() => {
            close();
            scrollToTop();
          }}
        >
          <Brand><EnvBadge /></Brand>
        </button>
        <nav className={s.links} aria-label="랜딩 메뉴">
          {NAV_LINKS.map((link) => (
            <Button key={link.href} href={link.href} variant="ghost" className={s.link}>{link.label}</Button>
          ))}
        </nav>
        <div className={s.actions}>
          <Button href={LOGIN_HREF} variant="ghost" className={s.link}>로그인</Button>
          <Button href={SIGNUP_HREF} className={s.wideOnly}>{SIGNUP_LABEL}</Button>
          <IconButton
            ref={toggleRef}
            variant="ghost"
            className={s.toggle}
            aria-label="메뉴"
            aria-controls="landing-menu"
            aria-expanded={open}
            onClick={toggle}
          >
            {open ? <Icon name="x" size={22} /> : <MenuIcon />}
          </IconButton>
        </div>
      </div>
      {/* 바깥(이 막)을 누르면 닫힌다. 키보드는 Esc 와 메뉴 버튼으로 닫는다. */}
      <div
        id="landing-menu"
        inert={!open}
        role="presentation"
        className={open ? `${s.overlay} ${s.open}` : s.overlay}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        <nav className={s.panel} aria-label="랜딩 메뉴">
          <ul className={s.panelList}>
            {NAV_LINKS.map((link) => (
              <li key={link.href}>
                {link.href.startsWith("#")
                  ? <a href={link.href} className={s.panelLink} onClick={close}>{link.label}</a>
                  : <Link href={link.href} className={s.panelLink} onClick={close}>{link.label}</Link>}
              </li>
            ))}
          </ul>
          <div className={s.panelActions}>
            <Button href={LOGIN_HREF} onClick={close}>로그인</Button>
            <Button href={SIGNUP_HREF} onClick={close}>{SIGNUP_LABEL}</Button>
          </div>
        </nav>
      </div>
    </header>
  );
}

// 공용 Icon 에 메뉴(가로 세 줄) 그림이 없어 같은 격자와 굵기로 그린다.
function MenuIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}
