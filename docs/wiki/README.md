# Dayflow 개발 위키

Dayflow 를 처음 만지는 개발자가 "어디에 있고, 어떻게 돌아가고, 무엇을 조심해야 하는지"를 빨리 찾게 하려는 문서 모음이다. 모든 내용은 저장소 코드를 기준으로 썼고, 코드와 다르면 코드가 맞다.

## 처음 왔다면

1. [시작하기](getting-started.md) — 로컬에서 앱을 띄우고(포트 3000, 데모 모드), 커밋 전에 `pnpm verify` 를 돌린다.
2. [아키텍처](architecture.md) — 요청 흐름, 라우트, PC·모바일 화면, 데이터 계층을 한 번 훑는다.
3. 고칠 기능이 정해졌으면 [기능별 가이드](features.md) 에서 그 절을 읽는다.

## 페이지

```mermaid
flowchart LR
  Q["무엇을 하려고 하나?"]
  Q --> A["처음 띄워 본다"] --> A1["시작하기"]
  Q --> B["구조를 알고 싶다"] --> B1["아키텍처"]
  Q --> C["기능을 고친다"] --> C1["기능별 가이드"]
  Q --> D["화면을 만든다"] --> D1["프론트 규칙"]
  Q --> P["결제·환불을 다룬다"] --> P1["결제"]
  Q --> E["테이블을 바꾼다"] --> E1["DB"]
  Q --> F["배포한다"] --> F1["환경과 배포"]
  Q --> G["검증한다"] --> G1["테스트"]
  Q --> H["문제가 생겼다"] --> H1["운영 대응"]
```

| 페이지 | 이럴 때 읽는다 |
| --- | --- |
| [시작하기](getting-started.md) | 처음 설치, 명령어, 커밋 전 검증, 브랜치·커밋 규칙 |
| [아키텍처](architecture.md) | 요청 흐름, 라우트 트리, 데이터 계층, 인증, 플랜으로 막힌 기능, "어느 층을 고치나" |
| [기능별 가이드](features.md) | 기능마다 화면·훅·로직·DB·테스트 위치와 깨뜨리면 안 되는 규칙 |
| [프론트 규칙](frontend.md) | 토큰, CSS 모듈, 공용 컴포넌트, 접근성, 문구 톤, 새 화면 체크리스트 |
| [결제](billing.md) | 구독 상태, 청구 작업, 결과를 모를 때, 카드 변경·해지·환불, 토스 웹훅, 운영자 명령, 결제를 여는 순서 |
| [DB](database.md) | 테이블 지도, 마이그레이션 목록, 트리거·RPC, RLS 규칙, 마이그레이션 추가 절차 |
| [환경과 배포](environments.md) | 로컬·개발 서버·운영 구분, 환경 변수 표, 브랜치 흐름, 스키마 반영 순서 |
| [테스트](testing.md) | 단위·서버·DB·e2e·운영 스모크 테스트를 돌리고 쓰는 법 |
| [운영 대응](runbook.md) | 로그인 튕김, 데이터 로드 실패, 결제·환불 미반영 같은 증상별 확인 순서 |

## 다른 문서와의 관계

위키는 길잡이다. 원본이 따로 있는 내용은 위키에 옮기지 않고 링크한다.

| 문서 | 내용 |
| --- | --- |
| [CLAUDE.md](../../CLAUDE.md) | 작업 규칙 요약. Claude Code 세션이 자동으로 읽는다 |
| [docs/redesign-2026-12.md](../redesign-2026-12.md) | UI 스펙(토큰·공용 컴포넌트·화면별 규칙)의 원본 |
| [docs/dev-environment.md](../dev-environment.md) | 개발 서버 최초 설정 절차서(Vercel·Supabase·Google OAuth·토스 테스트 키) |
| [supabase/bootstrap/README.md](../../supabase/bootstrap/README.md) | 빈 Supabase 프로젝트를 저장소만으로 만드는 절차 |
| [supabase/checks/README.md](../../supabase/checks/README.md) | 배포 전 읽기 전용 구조 점검 |
| [docs/supabase-e2e-checklist.md](../supabase-e2e-checklist.md) | Supabase 연동 수동 점검표 |
| [docs/schema-alignment.md](../schema-alignment.md) | 도메인 타입 ↔ 컬럼 매핑 |
| [docs/ts-nocheck-inventory.md](../ts-nocheck-inventory.md) | 타입·린트 우회 코드 목록 |

## 위키를 고칠 때

- 코드를 바꾼 PR 에서 관련 페이지도 같이 고친다. 파일 경로·함수 이름·한도 값처럼 코드와 함께 바뀌는 것이 가장 먼저 낡는다.
- 경로는 저장소 기준 상대 경로를 백틱으로 쓰고, 실제로 있는지 확인한다.
- 비밀 값, Supabase 프로젝트 주소, 개인 정보는 쓰지 않는다. 저장소는 공개다. 변수 이름은 써도 된다.
- 평서체(-다)로 쓰고, 표와 짧은 목록을 우선한다.
