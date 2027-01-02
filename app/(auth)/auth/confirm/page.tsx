import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { authConfirmUrl, authLoginUrl } from "@/lib/auth/flow";
import { ConfirmClient } from "./ConfirmClient";

export const metadata: Metadata = { title: "로그인 확인", robots: { index: false, follow: false } };

const BASE = "https://dayflow.invalid";

export default async function ConfirmPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const url = new URL(BASE);
  for (const [name, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") url.searchParams.set(name, value);
  }
  const link = authConfirmUrl(url)?.searchParams;
  if (!link) {
    const login = authLoginUrl(BASE, null, "auth_failed");
    redirect(login.pathname + login.search);
  }
  return <ConfirmClient fields={[...link]} recovery={link.get("type") === "recovery"} />;
}
