// 구글 동의 화면을 열기 전에 부른다.
import { createConnectHandler, googleDeps } from "@/lib/google-calendar/server";

export const runtime = "nodejs";

export const POST = createConnectHandler(googleDeps);
