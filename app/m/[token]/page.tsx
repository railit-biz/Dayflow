// 로그인 없이 여는 읽기 전용 메모. 공유를 끄면 바로 닫혀야 하므로 캐시하지 않는다.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadSharedMemo } from "@/lib/shared-memo";
import { SharedMemoFailed, SharedMemoPage } from "@/screens/shared-memo/SharedMemoPage";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "공유받은 메모",
  description: "Dayflow로 공유한 메모예요",
  robots: { index: false, follow: false },
  // 메모 안의 링크와 이미지에 이 주소가 전해지지 않게 한다.
  referrer: "no-referrer",
};

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let memo;
  try {
    memo = await loadSharedMemo(token);
  } catch (error) {
    console.error("[memo] 공유 메모 조회 실패", error instanceof Error ? error.message : "");
    return <SharedMemoFailed />;
  }
  if (!memo) notFound();
  return <SharedMemoPage memo={memo} />;
}
