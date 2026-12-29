"use client";

import { PCForgot } from "@/screens/auth/PcForgot";
import { ForgotScreen } from "@/screens/auth/MobileForgot";
import { useAuthScreen } from "@/screens/auth/authRoute";
import { AuthSkeleton } from "../AuthSkeleton";

// 1·2단계: 재설정 메일 요청 → 메일 확인. 메일 링크는 /auth/callback 을 거쳐 /reset-password 로 온다.
export default function ForgotClient() {
  const { hydrated, isMobile, onSwitch } = useAuthScreen();

  if (!hydrated) return <AuthSkeleton recoveryStep={0} />;
  if (isMobile) {
    return <ForgotScreen mode="request" lang="ko" onSwitch={onSwitch} />;
  }
  return <PCForgot mode="request" lang="ko" onSwitch={onSwitch} />;
}
