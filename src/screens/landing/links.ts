import { IMAGE_TOOLS_PUBLIC } from "@/lib/feature-flags";

export const LOGIN_HREF = "/login";
export const SIGNUP_HREF = "/signup";
/** 시작 버튼 문구는 어디서나 같다 */
export const SIGNUP_LABEL = "무료로 시작하기";

export interface LandingLink {
  href: string;
  label: string;
}

const TOOLS: readonly LandingLink[] = IMAGE_TOOLS_PUBLIC ? [{ href: "/tools/crop", label: "무료 도구" }] : [];

export const PRODUCT_LINKS: readonly LandingLink[] = [
  { href: "#features", label: "기능" },
  { href: "#demo", label: "데모" },
  { href: "#gallery", label: "미리보기" },
  { href: "#pricing", label: "요금" },
  ...TOOLS,
];

export const NAV_LINKS: readonly LandingLink[] = [...PRODUCT_LINKS, { href: "#faq", label: "FAQ" }];
