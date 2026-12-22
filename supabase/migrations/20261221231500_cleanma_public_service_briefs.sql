-- Public CleanMa professional-service requests are not tenant orders.
create table private.cleanma_public_service_briefs (
 id uuid primary key,
 service text not null check(service in ('custom-reporting','new-website','website-modernisation')),
 email text not null check(length(email) between 3 and 254),
 brief text not null check(length(btrim(brief)) between 20 and 1150),
 website text check(length(website)<=254 and website ~ '^https?://'),
 ip_tag text not null check(ip_tag ~ '^[a-f0-9]{64}$'),
 created_at timestamptz not null default now(),
 checkout_created_at timestamptz,
 checkout_price text check(checkout_price ~ '^price_[A-Za-z0-9_]+$'),
 checkout_amount integer check(checkout_amount between 1 and 99999999),
 checkout_mode text check(checkout_mode in ('test','live')),
 checkout_session text unique,
 payment text not null default 'not_started' check(payment in ('not_started','pending','paid','expired','failed')),
 paid_at timestamptz,
 check((website is not null)=(service='website-modernisation')),
 check(checkout_session is null or checkout_session ~ ('^cs_'||checkout_mode||'_[A-Za-z0-9_]+$'))
);
alter table private.cleanma_public_service_briefs enable row level security;
revoke all on private.cleanma_public_service_briefs from public,anon,authenticated;
create index cleanma_public_service_rate_ip on private.cleanma_public_service_briefs(ip_tag,created_at);
create index cleanma_public_service_rate_email on private.cleanma_public_service_briefs(email,created_at);
create index cleanma_public_service_recent on private.cleanma_public_service_briefs(created_at desc,id desc);

create function public.cleanma_public_service_store(action text, data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 k uuid := (data->>'id')::uuid;
 target private.cleanma_public_service_briefs%rowtype;
begin
 if action='list' then
  return coalesce((select jsonb_agg(to_jsonb(l) order by l.created_at desc,l.id desc) from (
   select id,service,email,brief,website,payment,created_at,paid_at
   from private.cleanma_public_service_briefs order by created_at desc,id desc limit 100
  ) l),'[]'::jsonb);
 end if;
 if action='save' then
  perform pg_advisory_xact_lock(806452110);
  select p.* into target from private.cleanma_public_service_briefs p where p.id=k;
  if found then
   if target.email is distinct from data->>'email' or target.service is distinct from data->>'service'
     or target.brief is distinct from data->>'brief' or target.website is distinct from data->>'website'
   then return jsonb_build_object('error','conflict'); end if;
  else
   if (select count(*) from private.cleanma_public_service_briefs p
       where p.ip_tag=data->>'ip_tag' and p.created_at>now()-interval '1 hour')>=12
     or (select count(*) from private.cleanma_public_service_briefs p
       where p.email=data->>'email' and p.created_at>now()-interval '1 hour')>=4
     or (select count(*) from private.cleanma_public_service_briefs p
       where p.created_at>now()-interval '1 day')>=1000
   then return jsonb_build_object('error','rate_limit'); end if;
   insert into private.cleanma_public_service_briefs(id,service,email,brief,website,ip_tag)
     values(k,data->>'service',data->>'email',data->>'brief',data->>'website',data->>'ip_tag') returning * into target;
  end if;
  return jsonb_build_object('id',target.id);
 elsif action='reserve' then
  update private.cleanma_public_service_briefs p
    set checkout_price=data->>'price',checkout_amount=(data->>'amount')::integer,checkout_mode=data->>'mode',
      checkout_created_at=now(),payment='pending'
    where p.id=k and p.payment='not_started';
 elsif action='bind' then
  update private.cleanma_public_service_briefs p set checkout_session=data->>'session'
    where p.id=k and p.payment='pending' and p.checkout_mode=data->>'mode'
      and (p.checkout_session is null or p.checkout_session=data->>'session');
  return to_jsonb(found);
 elsif action='update' then
  if data->>'payment' is null or data->>'payment' not in ('paid','failed','expired') then return 'false'::jsonb; end if;
  update private.cleanma_public_service_briefs p
    set payment=case when p.payment='paid' then 'paid' else data->>'payment' end,
        paid_at=case when data->>'payment'='paid' then coalesce(p.paid_at,now()) else p.paid_at end
    where p.id=k and p.checkout_mode=data->>'mode' and p.checkout_session=data->>'session';
  return to_jsonb(found);
 elsif action<>'snapshot' then
  return null;
 end if;
 select p.* into target from private.cleanma_public_service_briefs p where p.id=k;
 if not found then return null; end if;
 return jsonb_build_object('id',target.id,'price',target.checkout_price,'amount',target.checkout_amount,
   'mode',target.checkout_mode,'session',target.checkout_session,'payment',target.payment,'opened',target.checkout_created_at);
end;
$$;
revoke all on function public.cleanma_public_service_store(text,jsonb) from public,anon,authenticated;
grant execute on function public.cleanma_public_service_store(text,jsonb) to service_role;
