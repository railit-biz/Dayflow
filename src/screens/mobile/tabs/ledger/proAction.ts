import { PRO_HREF } from "@/screens/txns/txnTabs";

/** Pro 안내로 잇는 줄의 동작. 시트를 열 수 없으면 플랜이 있는 설정 화면으로 간다. */
export const proAction = (onUpgrade?: () => void) =>
  onUpgrade ? { onClick: onUpgrade, "aria-haspopup": "dialog" as const } : { href: PRO_HREF };
