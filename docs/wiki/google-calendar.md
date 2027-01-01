# 구글 캘린더 연동

구글 캘린더의 일정을 읽어 캘린더와 홈 "다가오는 일"에 함께 보여 준다. 구글에는 쓰지 않고, 일정을 DB 에 저장하지 않는다. 무료다.

[← 위키 홈](README.md)

## 흐름

```mermaid
flowchart TD
  A["설정 > 연동<br/>연결하기"] --> B["POST /api/google-calendar/connect<br/>state · PKCE 를 암호화한 쿠키"]
  B --> C["구글 동의 화면"]
  C --> D["GET …/callback<br/>쿠키 · state · 로그인한 계정 확인"]
  D -- "두 권한을 모두 허용" --> E[("google_calendar_connections<br/>암호화한 갱신 토큰")]
  D -- "일부만 허용 · 저장 실패" --> F["받은 권한을 취소하고 까닭을 알림"]
```

```mermaid
flowchart LR
  V["캘린더 · 홈"] -- "보는 기간" --> E["GET /api/google-calendar/events"]
  E --> G["구글: 표시를 켠 캘린더의 일정"]
  G -- "성공" --> S["구글 표시와 함께 보임"]
  G -- "권한 거절" --> R["broken = true<br/>다시 연결하기"]
  G -- "장애" --> X["502 · 다시 시도"]
```

- 내 일정은 구글이 답하지 않아도 그대로 나온다.
- 화면은 연결된 사람만 구글에 묻고, 같은 기간은 5분 동안 다시 묻지 않는다.
- 거절한 초대, 취소된 일정, 근무 위치는 뺀다. 여러 날 일정은 날마다 한 줄씩 나온다.
- 끊기와 탈퇴는 연결 정보를 지우고 구글 권한을 취소한다. 구글은 **같은 구글 클라우드 프로젝트에 준 권한을 함께 취소할 수 있다.** 그래서 구글 로그인과 다른 프로젝트를 쓴다.

## 구글 콘솔 설정

환경마다 프로젝트를 따로 만든다(개발·운영).

1. [Google Cloud Console](https://console.cloud.google.com/) 에서 새 프로젝트를 만든다.
2. **API 및 서비스 > 라이브러리**에서 **Google Calendar API** 를 사용 설정한다.
3. **Google 인증 플랫폼**에서 앱 이름, 지원 메일, 대상(**외부**)을 정한다.
4. **데이터 액세스**에서 범위 두 개를 추가한다.
   - `https://www.googleapis.com/auth/calendar.events.readonly`
   - `https://www.googleapis.com/auth/calendar.calendarlist.readonly`
5. **대상 > 테스트 사용자**에 시험할 구글 계정을 넣는다. 넣지 않은 계정은 연결할 수 없다.
6. **클라이언트 > 클라이언트 만들기**에서 **웹 애플리케이션**을 고르고, 승인된 리디렉션 URI 를 넣는다.
   - 개발: `https://dev.dayflow.cloud/api/google-calendar/callback`, `http://localhost:3000/api/google-calendar/callback`
   - 운영: `https://www.dayflow.cloud/api/google-calendar/callback`
7. 클라이언트 ID 와 보안 비밀번호를 환경 변수에 넣고 **다시 배포한다.**

| 변수(모두 서버 전용) | 넣을 값 |
| --- | --- |
| `GOOGLE_CALENDAR_CLIENT_ID` | 클라이언트 ID |
| `GOOGLE_CALENDAR_CLIENT_SECRET` | 클라이언트 보안 비밀번호 |
| `GOOGLE_CALENDAR_TOKEN_KEY` | `openssl rand -hex 32`. 환경마다 다르게. 바꾸면 모두 다시 연결해야 한다 |

- `SUPABASE_SERVICE_ROLE_KEY` 와 마이그레이션 `0026` 도 필요하다.
- 하나라도 없으면 API 는 501 이고 화면에는 "준비중"으로 나온다.
- 개인정보처리방침과 첫 화면의 질문은 **빌드할 때** 이 값이 있는지 보고 문구를 정한다.

## 운영에 열기 전

- **테스트 상태**에서는 갱신 토큰이 7일 뒤 만료돼 다시 연결해야 한다.
- 모두에게 열려면 구글의 확인(검수)을 받는다. 확인 전에는 경고 화면이 나오고 연결할 수 있는 사람 수가 제한된다. 공개된 개인정보처리방침, 도메인 소유 확인, 권한을 쓰는 까닭, 시연 영상을 요구할 수 있다.
- 개인정보처리방침의 "초안" 안내가 없어야 한다(`src/lib/legal.ts`).

## 코드와 테스트

| 위치 | 하는 일 |
| --- | --- |
| `src/lib/google-calendar/server.ts` | API 네 개의 본체와 저장소 |
| `src/lib/google-calendar/api.ts` | 구글 호출, 일정 거르기 |
| `src/lib/google-calendar/seal.ts` | 토큰과 쿠키 암호화(AES-256-GCM). 사용자 id 를 함께 묶어 다른 행으로 옮기면 열리지 않는다 |
| `src/lib/google-calendar/calendar-events.ts` | 화면이 쓰는 일정으로 변환(현지 날짜) |
| `src/data/useGoogleCalendar.ts` | 연결 상태, 기간별 일정 |
| `src/screens/settings/sections/GoogleCalendarCard.tsx`, `src/components/GoogleCalendarNotice.tsx` | 연결 카드, 읽지 못했을 때의 안내 |

`googleUrl` 이 있는 `CalendarEvent` 는 구글 일정이다. 저장하거나 수정창으로 넘기지 않는다.

테스트: `tests/server/google-calendar.test.ts`, `tests/google-calendar-view.test.ts`, `tests/db/google-calendar.test.sql`, `e2e/live/google-calendar.spec.ts`(가짜 구글). 실제 구글과의 연결은 개발 사이트에서 직접 확인한다.
