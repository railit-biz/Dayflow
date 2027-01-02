import { useCallback, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/data/auth";
import { toLocalYmd } from "@/lib/date";
import { toCalendarEvents } from "@/lib/google-calendar/calendar-events";
import type { GoogleConnection, GoogleEventsReply } from "@/lib/google-calendar/types";
import { isSupabaseConfigured } from "@/lib/supabase";
import { queryKeys } from "@/server/keys";
import { useDataModeStore } from "@/store/dataMode";
import type { CalendarEvent } from "@/types";

const API = "/api/google-calendar";
const STALE_MS = 5 * 60_000;

/** closed: 이 환경에서는 연동을 열지 않음(키 없음) */
type Connection = GoogleConnection | "closed";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(API + path, init);
  if (!response.ok) throw new Error(`google calendar ${response.status}`);
  return await response.json() as T;
}

async function fetchConnection(): Promise<Connection> {
  const response = await fetch(API);
  if (response.status === 501) return "closed";
  if (!response.ok) throw new Error(`google calendar ${response.status}`);
  return (await response.json() as { connection: GoogleConnection }).connection;
}

function useConnection() {
  const { status } = useAuth();
  const live = useDataModeStore((state) => state.mode) === "live" && isSupabaseConfigured && status === "authed";
  const query = useQuery({ queryKey: queryKeys.googleCalendar, queryFn: fetchConnection, enabled: live, staleTime: STALE_MS, retry: false });
  return { live, query };
}

/** demo: 데모·체험이라 연결할 계정이 없음 */
export type GoogleCalendarState = Connection | "demo" | "loading" | "error";

export interface GoogleCalendarControl {
  state: GoogleCalendarState;
  busy: boolean;
  /** 방금 한 연결·끊기가 잘못됐을 때의 안내 */
  error: string;
  retry: () => void;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
}

/** 연결 상태와 연결·끊기. 설정(PC)과 프로필(모바일)이 함께 쓴다. */
export function useGoogleCalendar(): GoogleCalendarControl {
  const client = useQueryClient();
  const { live, query } = useConnection();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const connect = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const { url } = await request<{ url: string }>("/connect", { method: "POST" });
      // 화면을 떠나므로 busy 를 풀지 않는다. 뒤로가기로 되살아나면 아래에서 다시 누를 수 있게 한다.
      window.addEventListener("pageshow", () => setBusy(false), { once: true });
      window.location.assign(url);
    } catch {
      setError("구글 로그인 화면을 열지 못했어요. 잠시 후 다시 시도해 주세요.");
      setBusy(false);
    }
  };
  const disconnect = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const { revoked } = await request<{ revoked: boolean }>("", { method: "DELETE" });
      client.setQueryData<Connection>(queryKeys.googleCalendar, "off");
      client.removeQueries({ queryKey: queryKeys.googleEvents });
      if (!revoked) setError("연결은 끊었지만 구글에 남은 권한을 취소하지 못했어요. 구글 계정의 보안 설정에서 Dayflow를 지워 주세요.");
    } catch {
      setError("연결을 끊지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  };

  const state = !live ? "demo" : query.data ?? (query.isError ? "error" : "loading");
  return { state, busy, error, retry: () => void query.refetch(), connect, disconnect };
}

/** reconnect: 다시 연결해야 함 · failed: 구글이 답하지 않음 */
export type GoogleProblem = "reconnect" | "failed" | null;

export interface GoogleEvents {
  connected: boolean;
  events: readonly CalendarEvent[];
  problem: GoogleProblem;
  retry: () => void;
}

const NONE: readonly CalendarEvent[] = [];

/** from~to("YYYY-MM-DD", 둘 다 포함)의 구글 일정. 연결하지 않았으면 비어 있고 구글에 묻지 않는다. */
export function useGoogleEvents(from: string, to: string): GoogleEvents {
  const client = useQueryClient();
  const { live, query: connection } = useConnection();
  const on = live && connection.data === "on";
  const query = useQuery({
    queryKey: [...queryKeys.googleEvents, from, to],
    enabled: on, staleTime: STALE_MS, retry: false,
    queryFn: async () => {
      const [start, end] = [from, to].map((ymd) => ymd.split("-").map(Number));
      const params = new URLSearchParams({
        from: new Date(start[0], start[1] - 1, start[2]).toISOString(),
        to: new Date(end[0], end[1] - 1, end[2] + 1).toISOString(),
      });
      const reply = await request<GoogleEventsReply>(`/events?${params}`);
      // 읽다가 끊긴 것을 알았으면 설정 화면도 바로 다시 연결을 보여 준다.
      if (reply.connection !== "on") client.setQueryData<Connection>(queryKeys.googleCalendar, reply.connection);
      return reply;
    },
  });
  const reply = on ? query.data : undefined;
  const events = useMemo(() => (reply ? toCalendarEvents(reply.events, from, to) : NONE), [reply, from, to]);
  const { refetch } = query;
  const retry = useCallback(() => void refetch(), [refetch]);
  const problem = live && connection.data === "reconnect" ? "reconnect"
    : on && query.isError ? "failed" : null;
  return { connected: on, events, problem, retry };
}

/** date("YYYY-MM-DD")가 든 달의 구글 일정. */
export function useGoogleMonth(date: string): GoogleEvents {
  const [year, month] = date.split("-").map(Number);
  return useGoogleEvents(toLocalYmd(new Date(year, month - 1, 1)), toLocalYmd(new Date(year, month, 0)));
}
