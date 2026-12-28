import { Badge } from "@/components/ui/Badge";
import { isProductionAppEnv } from "@/lib/app-env";

/** 개발 서버·로컬에서만 보이는 표시. 운영 화면과 헷갈리지 않게 로고나 제목 옆에 둔다. */
export function EnvBadge() {
  if (isProductionAppEnv()) return null;
  return <Badge tone="alert">개발</Badge>;
}
