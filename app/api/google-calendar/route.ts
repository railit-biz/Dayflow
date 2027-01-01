// 구글 캘린더 연결 상태와 끊기.
import { createDisconnectHandler, createStatusHandler, googleDeps } from "@/lib/google-calendar/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = createStatusHandler(googleDeps);
export const DELETE = createDisconnectHandler(googleDeps);
