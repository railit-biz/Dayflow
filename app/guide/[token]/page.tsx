// 비밀 링크로만 여는 "서비스 한눈에". 주소의 값이 SERVICE_GUIDE_TOKEN 과 다르면 없는 페이지로 답한다.
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { guideBlocks, guideTokenMatches } from "@/lib/guide";
import { GuidePage } from "@/screens/guide/GuidePage";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "서비스 한눈에",
  robots: { index: false, follow: false },
  // 바깥 링크를 누를 때 이 주소가 전해지지 않게 한다.
  referrer: "no-referrer",
};

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!guideTokenMatches(token, process.env.SERVICE_GUIDE_TOKEN)) notFound();
  // next.config.ts 의 outputFileTracingIncludes 가 이 파일을 배포본에 넣는다.
  const markdown = await readFile(path.join(process.cwd(), "docs/wiki/overview.md"), "utf8");
  // 첫 줄의 "위키 홈" 링크는 여기서 갈 곳이 없다.
  return <GuidePage blocks={guideBlocks(markdown.replace(/^\[← [^\n]*\n/m, ""))} />;
}
