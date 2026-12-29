#!/usr/bin/env bash
# 임시 Postgres 에 bootstrap 과 모든 마이그레이션을 순서대로 적용하고 tests/db/*.test.sql 을 실행한다.
# 원격 DB 에는 연결하지 않는다. Postgres 15 이상의 initdb·psql 이 필요하다.
#   pnpm test:db            모든 테스트
#   pnpm test:db ledger     이름에 ledger 가 들어간 테스트만
set -euo pipefail
cd "$(dirname "$0")/.."
bin=$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1 || true)
[ -n "$bin" ] && PATH="$bin:$PATH"
command -v initdb >/dev/null || { echo "initdb 를 찾지 못했어요. Postgres 를 설치해 주세요."; exit 1; }

work=$(mktemp -d)
as_pg() { "$@"; }
# initdb 는 root 로 실행할 수 없다.
if [ "$(id -u)" = 0 ]; then chown postgres "$work"; as_pg() { runuser -u postgres -- env PATH="$PATH" "$@"; }; fi
trap 'as_pg pg_ctl -D "$work/data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$work"' EXIT

as_pg initdb -D "$work/data" -U postgres -A trust -E UTF8 --locale=C >/dev/null
as_pg pg_ctl -D "$work/data" -w -l "$work/log" -o "-k $work -c listen_addresses='' -c fsync=off" start >/dev/null
sql() { as_pg psql -h "$work" -U postgres --no-psqlrc -q -v ON_ERROR_STOP=1 "$@"; }

as_pg createdb -h "$work" -U postgres base
for file in tests/db/supabase-stub.sql supabase/bootstrap/0000_base.sql supabase/migrations/*.sql; do
  sql -d base <"$file" >/dev/null 2>"$work/err" || { echo "적용 실패: $file"; cat "$work/err"; exit 1; }
done
echo "마이그레이션 적용 완료: $(ls supabase/migrations | tail -1) 까지"

failed=0
for file in tests/db/*"${1:-}"*.test.sql; do
  [ -e "$file" ] || continue
  as_pg createdb -h "$work" -U postgres -T base t
  if sql -d t <"$file" >"$work/out" 2>&1; then echo "ok   $file"; else echo "FAIL $file"; cat "$work/out"; failed=1; fi
  as_pg dropdb -h "$work" -U postgres t
done
exit $failed
