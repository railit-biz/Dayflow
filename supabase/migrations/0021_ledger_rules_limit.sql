-- 무료 한도(3개)를 넘는 반복 거래가 거래 없이 next_month 만 옮겨 달을 건너뛰던 문제를 고친다.
-- 한도를 넘는 동안 멈춰 두고, 다시 Pro 가 되거나 앞 규칙을 지워 한도 안으로 들어오면 밀린 달을 한꺼번에 기록한다.
-- 순서는 created_at,id 이고 예산은 세지 않는다. 나머지 동작은 0016 과 같다.
-- 0021 을 적용하기 전에 이미 건너뛴 달은 되돌리지 않는다.
create or replace function public.post_due_ledger_rules() returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
  owner_id uuid := auth.uid();
  today date := (now() at time zone 'Asia/Seoul')::date;
  r public.ledger_rules%rowtype;
  m date;
  due date;
  cid uuid;
  direction text;
  item public.transactions%rowtype;
  posted jsonb := '[]';
  position_no int := 0;
  pro boolean;
begin
  if owner_id is null then raise exception '로그인이 필요해요.'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text,16));
  select exists(select 1 from public.profiles where id=owner_id and plan='pro') into pro;
  for r in select * from public.ledger_rules where user_id=owner_id and kind<>'budget'
    order by created_at,id for update loop
    position_no := position_no+1;
    -- 무료 한도를 넘는 규칙은 next_month 까지 그대로 둔다.
    continue when not pro and position_no>3;
    m := r.next_month;
    direction := case when r.kind='in' then 'income' else 'expense' end;
    cid := null;
    while m <= today loop
      due := least(m+r.billing_day-1,(m+interval '1 month - 1 day')::date);
      exit when due > today;
      if not exists(
        select 1 from public.transactions t where t.user_id=owner_id and t.kind=direction
          and t.amount=r.amount and lower(btrim(t.description))=lower(btrim(r.label))
          and t.occurred_at >= (due::timestamp at time zone 'Asia/Seoul')
          and t.occurred_at < ((due+1)::timestamp at time zone 'Asia/Seoul')
      ) then
        if cid is null then
          insert into public.categories(user_id,kind,name) values(owner_id,direction,r.category)
            on conflict (user_id,kind,name) do nothing;
          select id into strict cid from public.categories where user_id=owner_id and kind=direction and name=r.category;
        end if;
        insert into public.transactions(user_id,kind,amount,description,category_id,occurred_at)
          values(owner_id,direction,r.amount,r.label,cid,(due::timestamp at time zone 'Asia/Seoul'))
          returning * into item;
        posted := posted || jsonb_build_array(jsonb_build_object('id',item.id,'date',due,'time','00:00',
          'type',r.kind,'label',r.label,'cat',r.category,'amount',case when r.kind='in' then r.amount else -r.amount end));
      end if;
      m := (m+interval '1 month')::date;
    end loop;
    if m<>r.next_month then
      update public.ledger_rules set next_month=m where id=r.id and user_id=owner_id;
    end if;
  end loop;
  return posted;
end;
$$;
revoke execute on function public.post_due_ledger_rules() from public,anon;
grant execute on function public.post_due_ledger_rules() to authenticated;
