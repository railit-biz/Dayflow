-- 0023_billing_cancel_request.sql
-- 청구 결과를 모르는 동안(pending_order_id)에도 받아 둔 해지.
--
-- 값은 해지를 예약한 시각이다. 결과가 정해지면 그 결과를 반영하는 같은 UPDATE 에서 해지까지 하고 비운다.
-- 결제됐으면 그 기간이 끝날 때, 결제되지 않았으면 바로 해지한다. 예약한 뒤에는 청구 요청을 다시 보내지 않고
-- 조회로만 확인하며, 토스에 결제가 없다는 답은 이 시각부터도 충분히 지났을 때만 믿는다.
--
-- 앱 코드가 이 열을 읽고 쓰므로 코드를 배포하기 전에 적용한다.

alter table public.billing_subscriptions
  add column if not exists cancel_requested_at timestamptz;

-- 예약은 결과를 기다리는 동안에만 있다. 예약을 못 보고 결과만 반영하면(그대로 두면 다음 달에 또 청구된다)
-- UPDATE 가 실패해 주문이 남고, 다음 청구 작업이 예약까지 함께 반영한다. 새 가입에 옛 예약이 남지도 않는다.
alter table public.billing_subscriptions
  drop constraint if exists billing_subscriptions_cancel_request_when_pending;
alter table public.billing_subscriptions
  add constraint billing_subscriptions_cancel_request_when_pending
    check (cancel_requested_at is null or pending_order_id is not null);

comment on column public.billing_subscriptions.cancel_requested_at is
  '해지를 예약한 시각. 청구 결과를 확인하는 동안에만 값이 있고, 결과와 함께 해지를 반영하면서 비운다.';
