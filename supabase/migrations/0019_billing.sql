-- 0019_billing.sql
-- 토스페이먼츠 자동결제(빌링)로 Pro 구독을 청구한다.
--
-- 토스는 정기 청구를 예약해 주지 않는다. 서버가 하루 한 번 next_charge_at 이 지난 구독을 찾아
-- 빌링키로 승인 API 를 호출한다(app/api/cron/billing). 자동결제 승인은 웹훅을 보내지 않으므로
-- 결과는 승인 API 응답으로만 반영한다.
--
-- 두 테이블 모두 결제 서버(service_role)만 읽고 쓴다. 빌링키가 들어 있어 일반 사용자에게는
-- 정책을 만들지 않고 권한도 회수한다. 화면은 /api/billing 이 필요한 값만 골라 돌려준다.

create table if not exists public.billing_subscriptions (
  user_id            uuid primary key references auth.users (id) on delete cascade,
  -- 토스 customerKey. 사용자 id 처럼 유추 가능한 값을 쓰지 말라는 토스 지침에 따라 무작위로 만든다.
  customer_key       text not null unique check (char_length(customer_key) between 22 and 255),
  billing            text check (billing in ('month', 'year')),
  status             text not null default 'none'
                     check (status in ('none', 'trialing', 'active', 'past_due', 'canceled', 'expired')),
  -- 토스가 발급한 불투명 문자열. 다시 조회할 수 없어 발급 즉시 저장한다. 해지·만료 시 지운다.
  billing_key        text check (char_length(billing_key) <= 200),
  card_label         text,
  trial_used         boolean not null default false,
  -- Pro 를 유지하는 끝 시각. 체험이면 체험 종료 시각.
  current_period_end timestamptz,
  -- 다음 청구 시각. null 이면 청구하지 않는다.
  next_charge_at     timestamptz,
  failed_count       integer not null default 0 check (failed_count >= 0),
  -- 결과를 아직 반영하지 못한 청구의 주문번호. 같은 주문번호와 멱등키로 다시 요청해 이중 청구를 막는다.
  -- null 일 때만 새 청구를 선점할 수 있어, 동시에 실행된 청구 작업이 같은 구독을 두 번 청구하지 않는다.
  pending_order_id   text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  -- 청구를 이어 가는 상태인데 카드가 없으면 청구도 만료도 안 되는 행이 남는다. 코드의 실수를 DB 에서 막는다.
  constraint billing_subscriptions_key_when_renewing
    check (status not in ('trialing', 'active', 'past_due') or billing_key is not null)
);

alter table public.billing_subscriptions enable row level security;
revoke all on public.billing_subscriptions from anon, authenticated;

create index if not exists billing_subscriptions_due_idx
  on public.billing_subscriptions (next_charge_at)
  where next_charge_at is not null;

drop trigger if exists billing_subscriptions_updated_at on public.billing_subscriptions;
create trigger billing_subscriptions_updated_at
  before update on public.billing_subscriptions
  for each row execute function public.set_updated_at();

-- 청구 시도 기록. 탈퇴해도 거래 기록은 남기도록 user_id 만 비운다.
create table if not exists public.billing_payments (
  order_id        text primary key check (char_length(order_id) between 10 and 64),
  user_id         uuid references auth.users (id) on delete set null,
  billing         text not null check (billing in ('month', 'year')),
  amount          integer not null check (amount > 0),
  status          text not null default 'pending' check (status in ('pending', 'done', 'failed')),
  payment_key     text check (char_length(payment_key) <= 200),
  failure_code    text,
  failure_message text,
  approved_at     timestamptz,
  period_end      timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

alter table public.billing_payments enable row level security;
revoke all on public.billing_payments from anon, authenticated;

create index if not exists billing_payments_user_idx
  on public.billing_payments (user_id, created_at desc);

drop trigger if exists billing_payments_updated_at on public.billing_payments;
create trigger billing_payments_updated_at
  before update on public.billing_payments
  for each row execute function public.set_updated_at();

comment on table public.billing_subscriptions is
  'Pro 자동결제 상태. 결제 서버(service_role)만 접근. 빌링키 포함.';
comment on table public.billing_payments is
  'Pro 자동결제 청구 시도 기록. 결제 서버(service_role)만 접근.';
