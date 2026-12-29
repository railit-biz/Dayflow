-- 0022_billing_plan_off.sql
-- 구독은 끝났는데 profiles.plan 을 내리지 못한 경우를 기록한다.
--
-- 구독을 끝내는 일과 플랜을 내리는 일은 다른 표를 바꾸는 두 요청이라 중간에 끊길 수 있다.
-- 끊기면 expired 행은 다시 읽지 않아 결제 없이 Pro 가 계속 켜진다. "expired 인데 Pro 인 사람"을 찾아
-- 내리면 LemonSqueezy 로 결제했거나 운영자가 직접 준 Pro 까지 내리므로, 내릴 일이 남았다는 사실을
-- 구독을 끝내는 같은 UPDATE 에 남긴다. 청구 작업(app/api/cron/billing)이 이 값을 보고 이어서 내린다.
--
-- 값은 Pro 가 끝난 시각이다. 플랜은 이 시각까지의 변경만 덮으므로(plan_updated_at 비교)
-- 그사이 재가입했거나 다른 경로로 받은 Pro 는 그대로 남는다.
--
-- 앱 코드가 이 열을 읽고 쓰므로 코드를 배포하기 전에 적용한다.

alter table public.billing_subscriptions
  add column if not exists plan_off_at timestamptz;

create index if not exists billing_subscriptions_plan_off_idx
  on public.billing_subscriptions (plan_off_at)
  where plan_off_at is not null;

comment on column public.billing_subscriptions.plan_off_at is
  'Pro 가 끝난 시각. profiles.plan 을 아직 내리지 못했을 때만 값이 있고 내리면 비운다.';
