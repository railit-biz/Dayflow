-- 0020_billing_refunds.sql
-- 토스에서 취소된 결제를 기록한다.
--
-- 취소 한 건이 billing_refunds 한 행이다. 토스가 취소마다 주는 transactionKey 가 기본 키라서
-- 웹훅 재전송과 운영자 스크립트가 같은 취소를 여러 번 반영해도 한 번만 남는다.
-- billing_payments.refunded_amount 는 이 표의 합계다. 둘이 어긋나지 않도록
-- billing_record_refunds() 한 트랜잭션으로만 쓴다.
--
-- 0019 와 같이 결제 서버(service_role)만 읽고 쓴다.

create table if not exists public.billing_refunds (
  -- 토스 식별자 최대 길이(transactionKey 64자, cancelReason 200자)를 따른다.
  transaction_key text primary key check (char_length(transaction_key) between 1 and 64),
  order_id        text not null references public.billing_payments (order_id),
  amount          integer not null check (amount > 0),
  reason          text check (char_length(reason) <= 200),
  canceled_at     timestamptz not null,
  created_at      timestamptz not null default now()
);

alter table public.billing_refunds enable row level security;
revoke all on public.billing_refunds from anon, authenticated;

create index if not exists billing_refunds_order_idx
  on public.billing_refunds (order_id);

alter table public.billing_payments
  add column if not exists refunded_amount   integer not null default 0,
  -- 마지막 취소 시각.
  add column if not exists refunded_at       timestamptz,
  -- 환불에 따른 구독·플랜 처리를 마친 시각. 비어 있으면 다시 실행할 때 나머지를 마저 처리한다.
  -- 채워진 뒤에는 같은 취소가 다시 와도 그사이 새로 시작한 구독을 건드리지 않는다.
  add column if not exists refund_applied_at timestamptz,
  add column if not exists receipt_url       text;

alter table public.billing_payments
  drop constraint if exists billing_payments_refunded_range,
  add constraint billing_payments_refunded_range check (refunded_amount between 0 and amount),
  drop constraint if exists billing_payments_refunded_at_set,
  add constraint billing_payments_refunded_at_set check ((refunded_amount = 0) = (refunded_at is null)),
  drop constraint if exists billing_payments_receipt_https,
  add constraint billing_payments_receipt_https
    check (receipt_url like 'https://%' and char_length(receipt_url) <= 2000);

-- 취소 목록을 기록하고 합계를 다시 계산한다. 결제 행을 잠가 동시에 두 번 불려도 차례로 처리한다.
-- p_refunds: [{ "transaction_key": text, "amount": integer, "reason": text|null, "canceled_at": timestamptz }]
create or replace function public.billing_record_refunds(p_order_id text, p_refunds jsonb)
returns table (refunded_amount integer, refunded_at timestamptz, added integer)
language plpgsql
security invoker
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_status text;
  v_added  integer;
  v_total  integer;
  v_last   timestamptz;
begin
  select status into v_status from public.billing_payments where order_id = p_order_id for update;
  if not found then
    raise exception 'billing payment not found' using errcode = 'P0002';
  end if;
  if v_status <> 'done' then
    raise exception 'billing payment is not done' using errcode = '55000';
  end if;

  insert into public.billing_refunds (transaction_key, order_id, amount, reason, canceled_at)
  select r.transaction_key, p_order_id, r.amount, r.reason, r.canceled_at
    from jsonb_to_recordset(p_refunds) as r(transaction_key text, amount integer, reason text, canceled_at timestamptz)
  on conflict (transaction_key) do nothing;
  get diagnostics v_added = row_count;

  -- 이미 있던 취소가 다른 주문이나 다른 금액이면 무언가 잘못된 것이라 전체를 되돌린다.
  if exists (
    select 1
      from jsonb_to_recordset(p_refunds) as r(transaction_key text, amount integer)
      join public.billing_refunds b on b.transaction_key = r.transaction_key
     where b.order_id <> p_order_id or b.amount <> r.amount
  ) then
    raise exception 'refund does not match the recorded one' using errcode = '23505';
  end if;

  select coalesce(sum(b.amount), 0)::integer, max(b.canceled_at)
    into v_total, v_last
    from public.billing_refunds b
   where b.order_id = p_order_id;
  if v_added > 0 then
    update public.billing_payments
       set refunded_amount = v_total, refunded_at = v_last
     where order_id = p_order_id;
  end if;
  return query select v_total, v_last, v_added;
end;
$$;

-- 함수는 기본으로 모두에게 실행 권한이 있고 Supabase 는 anon·authenticated 에도 따로 준다.
revoke all on function public.billing_record_refunds(text, jsonb) from public, anon, authenticated;
grant execute on function public.billing_record_refunds(text, jsonb) to service_role;

comment on table public.billing_refunds is
  '토스 결제 취소 기록. 결제 서버(service_role)만 접근하고 billing_record_refunds() 로만 쓴다.';
comment on function public.billing_record_refunds(text, jsonb) is
  '취소 목록을 중복 없이 기록하고 billing_payments 의 환불 합계를 맞춘다. service_role 전용.';
