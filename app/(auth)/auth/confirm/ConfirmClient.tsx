"use client";

import { useAuth } from "@/data/auth";
import { ConfirmLink, type ConfirmLinkProps } from "@/screens/auth/ConfirmLink";

// 지금 로그인한 계정은 브라우저에서 읽는다. 서버 컴포넌트는 갱신된 세션 쿠키를 저장하지 못한다.
export function ConfirmClient(props: Omit<ConfirmLinkProps, "currentEmail">) {
  return <ConfirmLink {...props} currentEmail={useAuth().user?.email ?? null} />;
}
