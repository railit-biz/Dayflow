# Supabase 배포 전 읽기 전용 점검

[release.sql](release.sql)은 테이블, RLS 정책, 웹훅 기본 키, 플랜 보호·가입 트리거, 스티커·반복 거래·분류별 예산·자동 분류·저축 목표 한도 트리거, 거래 상대방 컬럼(0014), 가계부 규칙(0016)의 자동 기록 함수·권한을 확인한다. 결과 15행(테이블마다 한 행)에서 `structural_check`가 모두 `expected structure`인지 확인한다.

| 결과 | 확인할 곳 |
| --- | --- |
| `check signup trigger` | `auth.users`에서 `public.handle_new_user()`를 부르는 트리거가 정확히 하나가 아니거나, 그 하나가 켜진 `after insert` 행 트리거가 아니다. 이름은 보지 않는다. 둘 이상이면 가입마다 `profiles` insert가 두 번 돌아 모든 가입이 실패한다. 새 프로젝트는 [bootstrap/0000_base.sql](../bootstrap/0000_base.sql), 운영은 [bootstrap/verify-base.sql](../bootstrap/verify-base.sql) 결과와 대조한다 |
| `check counterparty column` | `transactions.counterparty`가 기본값 없는 nullable `text`가 아니다 (0014) |
| `check rule policy` | `ledger_rules`·`category_rules`·`savings_goals`에 `ALL` 정책이 정확히 하나가 아니다 (0016~0018) |
| `check rule limit trigger` | 위 세 테이블에 한도 함수(`check_ledger_quota()`·`check_category_rule_limit()`·`check_savings_limit()`)를 부르는 켜진 `after insert` 행 트리거가 없다 (0016~0018) |
| `check ledger posting function` | `post_due_ledger_rules()`가 없거나, `security definer`이거나, `authenticated` 실행 권한이 없거나 `anon`이 실행할 수 있다 (0016) |
| `check ledger grants` | `authenticated`의 `ledger_rules` 권한이 select·delete, `insert(kind, label, category, amount, billing_day, next_month)`, `update(amount, next_month)`와 다르거나 `anon`에게 권한이 있다 (0016) |

앱을 배포하기 전에 대상 프로젝트의 Supabase SQL Editor에서 점검 SQL을 실행한다. 로컬 Supabase의 PostgreSQL 포트가 54322인 경우에는 저장소 루트에서 다음 명령을 실행할 수 있다.

```sh
psql --no-psqlrc --set=ON_ERROR_STOP=1 --host=127.0.0.1 --port=54322 \
  --username=postgres --dbname=postgres \
  --file=supabase/checks/release.sql
```

`psql`의 성공 종료는 쿼리 실행만 확인하므로 결과 행도 확인한다. 이 점검은 시스템 카탈로그만 읽으며 사용자 기록을 조회하거나 변경하지 않는다.
