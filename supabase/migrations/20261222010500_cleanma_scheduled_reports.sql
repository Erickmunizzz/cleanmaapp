-- Standalone reporting only. Depends on signer contact migration 20261222005744.
-- Nothing is opted in or scheduled by this migration.
create table private.cleanma_report_opt_ins (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  customer_id uuid,
  kind text not null check(kind in ('portal_monthly','branch_weekly')),
  recipient text not null check(length(recipient)<=254),
  enabled_at timestamptz not null default now(),
  enabled boolean not null default false,
  check((kind='portal_monthly')=(customer_id is not null)),
  foreign key(company_id,customer_id) references public.clients(company_id,id) on delete cascade,
  unique nulls not distinct(company_id,kind,customer_id)
);
create index cleanma_report_active_by_kind on private.cleanma_report_opt_ins(kind,id) where enabled;
create table private.cleanma_report_deliveries (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid not null references private.cleanma_report_opt_ins(id) on delete cascade,
  period_start date not null, period_end date not null,
  claim_at timestamptz not null default now(),
  state text not null default 'reserved' check(state in ('reserved','dispatching','empty','skipped','accepted','uncertain')),
  unique(subscription_id,period_start)
);
alter table private.cleanma_report_opt_ins enable row level security;
alter table private.cleanma_report_deliveries enable row level security;
revoke all on private.cleanma_report_opt_ins, private.cleanma_report_deliveries from public,anon,authenticated;

create function private.cleanma_report_recipient(p_company uuid,p_owner uuid,p_customer uuid,p_kind text)
returns text language sql stable security definer set search_path='' as $$
  select case when p_kind='branch_weekly' then lower(btrim(u.email))
    when p_kind='portal_monthly' then signer.email end
  from public.companies co
  join public.profiles p on p.id=p_owner and p.company_id=co.id and p.role='owner' and p.is_active
  join auth.users u on u.id=p.id and u.email_confirmed_at is not null and not u.is_anonymous and (u.banned_until is null or u.banned_until<=now())
  left join public.clients c on c.id=p_customer and c.company_id=co.id and not c.is_archived
  left join private.cleanma_portal_signer_contacts signer on signer.company_id=co.id and signer.customer_id=c.id
  where co.id=p_company and co.owner_user_id=p_owner
    and (p_kind='branch_weekly' or (p_kind='portal_monthly'
      and exists(select 1 from auth.users client_user
        where lower(btrim(client_user.email))=signer.email and client_user.id<>p_owner
          and client_user.email_confirmed_at is not null and not client_user.is_anonymous
          and (client_user.banned_until is null or client_user.banned_until<=now()))
      and exists(
      select 1 from public.client_portal_links l join private.cleanma_standalone_portal_links pl on pl.link_id=l.id
      where l.company_id=co.id and l.client_id=c.id and l.revoked_at is null and l.expires_at>now()
    )));
$$;

create function public.cleanma_report_settings(p_kind text,p_customer uuid,p_enable boolean default null,p_consent boolean default false,p_expected_recipient text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare company uuid:=private.cleanma_standalone_verified_owner(); actor uuid:=auth.uid(); target text; enabled_now boolean; saved_now boolean; product text;
begin
  if company is null or not exists(select 1 from public.companies co where co.id=company and co.owner_user_id=actor) then
    raise exception 'Verified company account owner required.' using errcode='42501';
  end if;
  if p_kind is null or p_kind not in ('portal_monthly','branch_weekly') or (p_kind='portal_monthly')<>(p_customer is not null) then
    raise exception 'Invalid report selection.' using errcode='22023';
  end if;
  if p_customer is not null and not exists(select 1 from public.clients c where c.id=p_customer and c.company_id=company and not c.is_archived) then
    raise exception 'Choose an active customer.' using errcode='42501';
  end if;
  product:=case p_kind when 'portal_monthly' then 'branded_client_portal' else 'advanced_multibranch' end;
  target:=private.cleanma_report_recipient(company,actor,p_customer,p_kind);
  if p_enable is true then
    if coalesce(private.cleanma_standalone_product_quantity(company,product),0)<1
      or p_consent is not true or target is null or target is distinct from p_expected_recipient or length(target)>254
      or target !~ '^[a-z0-9.!#$%&''*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}$'
      or target like '%..%' then
      raise exception 'Active product, valid recipient and explicit consent required.' using errcode='42501';
    end if;
    insert into private.cleanma_report_opt_ins(company_id,owner_id,customer_id,kind,recipient,enabled)
    values(company,actor,p_customer,p_kind,target,true)
    on conflict(company_id,kind,customer_id) do update set
      owner_id=excluded.owner_id,recipient=excluded.recipient,enabled=true,
      enabled_at=case when cleanma_report_opt_ins.enabled and cleanma_report_opt_ins.recipient=excluded.recipient
        and cleanma_report_opt_ins.owner_id=excluded.owner_id then cleanma_report_opt_ins.enabled_at else now() end;
  elsif p_enable is false then
    update private.cleanma_report_opt_ins s set enabled=false
    where s.company_id=company and s.kind=p_kind and s.customer_id is not distinct from p_customer;
  end if;
  select s.enabled,s.enabled and s.recipient=target and s.owner_id=actor and coalesce(private.cleanma_standalone_product_quantity(company,product),0)>0
  into saved_now,enabled_now from private.cleanma_report_opt_ins s
  where s.company_id=company and s.kind=p_kind and s.customer_id is not distinct from p_customer;
  return jsonb_build_object('enabled',coalesce(enabled_now,false),'saved',coalesce(saved_now,false),'recipient',target);
end;
$$;
revoke all on function private.cleanma_report_recipient(uuid,uuid,uuid,text),public.cleanma_report_settings(text,uuid,boolean,boolean,text) from public,anon,authenticated;
grant execute on function public.cleanma_report_settings(text,uuid,boolean,boolean,text) to authenticated;

-- Fixed previous London week/month, first three days to catch late scheduled runs.
-- No backfill, no retries from uncertain outcomes, and no period closed before opt-in.
create function public.cleanma_claim_scheduled_reports()
returns setof uuid language sql security definer set search_path='' as $$
  with local_day as(select (now() at time zone 'Europe/London')::date as d),
  periods as(
    select 'portal_monthly' as kind,(date_trunc('month',d::timestamp)-interval '1 month')::date as a,date_trunc('month',d::timestamp)::date as b
    from local_day where extract(day from d)<=3
    union all
    select 'branch_weekly',date_trunc('week',d::timestamp)::date-7,date_trunc('week',d::timestamp)::date
    from local_day where extract(isodow from d)<=3
  ), due as (
    select s.id,p.a,p.b from periods p join private.cleanma_report_opt_ins s on s.kind=p.kind
    where s.enabled and s.enabled_at <= p.b::timestamp at time zone 'Europe/London'
      and s.recipient=private.cleanma_report_recipient(s.company_id,s.owner_id,s.customer_id,s.kind)
      and private.cleanma_standalone_product_quantity(s.company_id,case s.kind when 'portal_monthly' then 'branded_client_portal' else 'advanced_multibranch' end)>0
      and not exists(select 1 from private.cleanma_report_deliveries x where x.subscription_id=s.id and x.period_start=p.a)
    order by p.b,s.id limit 5 for update of s skip locked
  )
  insert into private.cleanma_report_deliveries(subscription_id,period_start,period_end)
  select id,a,b from due on conflict(subscription_id,period_start) do nothing returning id;
$$;

-- Recheck consent, current email, role, current entitlement and link immediately before fetching one scoped snapshot.
create function public.cleanma_open_scheduled_report(p_claim uuid)
returns jsonb language sql security definer set search_path='' as $$
  with dispatch as(
    update private.cleanma_report_deliveries d set state='dispatching'
    where d.id=p_claim and d.state='reserved' and d.claim_at>now()-interval '10 minutes'
    returning d.*
  ), scope as(
    select s.*,d.period_start,d.period_end,co.name as brand
    from dispatch d join private.cleanma_report_opt_ins s on s.id=d.subscription_id
    join public.companies co on co.id=s.company_id
    where s.enabled
      and s.enabled_at<=d.period_end::timestamp at time zone 'Europe/London'
      and s.recipient=private.cleanma_report_recipient(s.company_id,s.owner_id,s.customer_id,s.kind)
      and private.cleanma_standalone_product_quantity(s.company_id,case s.kind when 'portal_monthly' then 'branded_client_portal' else 'advanced_multibranch' end)>0
  ), visit_data as (
    select v.id,v.title,v.scheduled_date,v.status from scope s
    join private.cleanma_standalone_portal_visits v on v.company_id=s.company_id and v.customer_id=s.customer_id
    where s.kind='portal_monthly' and v.scheduled_date>=s.period_start::timestamp at time zone 'Europe/London'
      and v.scheduled_date<s.period_end::timestamp at time zone 'Europe/London'
    order by v.scheduled_date,v.id limit 501
  ), branch_data as (
    select b.id,b.name,count(j.id) as assigned,count(j.id) filter(where j.status='completed') as completed,
      count(j.id) filter(where j.status in ('cancelled','canceled')) as cancelled,
      count(j.id) filter(where j.status in ('scheduled','in_progress')) as open,
      count(j.id) filter(where j.status not in ('completed','cancelled','canceled','scheduled','in_progress') or j.status is null) as other
    from scope s join private.cleanma_branches b on b.company_id=s.company_id
      and s.kind='branch_weekly' and private.cleanma_branch_enabled(s.company_id,b.id)
    left join private.cleanma_branch_visits v on v.company_id=s.company_id and v.branch_id=b.id
    left join public.jobs j on j.id=v.job_id and j.company_id=s.company_id
      and j.scheduled_date>=s.period_start::timestamp at time zone 'Europe/London'
      and j.scheduled_date<s.period_end::timestamp at time zone 'Europe/London'
    group by b.id,b.name order by b.name,b.id limit 501
  )
  select jsonb_build_object('kind',s.kind,'recipient',s.recipient,'brand',s.brand,'start',s.period_start,'end',s.period_end,
    'customer',c.name,'accent',b.primary_color,
    'over_limit',case s.kind when 'portal_monthly' then (select count(*)>500 from visit_data) else (select count(*)>500 from branch_data) end,
    'rows',case s.kind
      when 'portal_monthly' then (select coalesce(jsonb_agg(to_jsonb(v)-'id' order by scheduled_date,id),'[]') from visit_data v where (select count(*) from visit_data)<=500)
      else (select coalesce(jsonb_agg(to_jsonb(v)-'id' order by name,id),'[]') from branch_data v where (select count(*) from branch_data)<=500)
    end)
  from scope s left join public.clients c on c.id=s.customer_id and c.company_id=s.company_id
  left join public.client_portal_branding b on b.company_id=s.company_id and s.kind='portal_monthly';
$$;
create function public.cleanma_finish_scheduled_report(p_claim uuid,p_state text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  if p_state not in ('empty','skipped','accepted','uncertain') then raise exception 'Invalid state.'; end if;
  update private.cleanma_report_deliveries set state=p_state where id=p_claim and state in ('reserved','dispatching');
  return found;
end;
$$;
revoke all on function public.cleanma_claim_scheduled_reports(),public.cleanma_open_scheduled_report(uuid),public.cleanma_finish_scheduled_report(uuid,text) from public,anon,authenticated;
grant execute on function public.cleanma_claim_scheduled_reports(),public.cleanma_open_scheduled_report(uuid),public.cleanma_finish_scheduled_report(uuid,text) to service_role;

-- Add the provider name to the already token-scoped report (no new access).
create or replace function public.cleanma_standalone_portal_monthly_report(access_token uuid, report_month date)
returns jsonb language sql stable security definer set search_path = '' as $$
  with authorised as (
    select l.company_id, l.client_id, c.name, co.name as company_name,
      report_month::timestamp at time zone 'Europe/London' as from_at,
      (report_month + interval '1 month')::timestamp at time zone 'Europe/London' as to_at
    from public.client_portal_links l
    join private.cleanma_standalone_portal_links p on p.link_id=l.id
    join public.clients c on c.company_id=l.company_id and c.id=l.client_id
    join public.companies co on co.id=l.company_id
    where l.token=access_token and l.revoked_at is null and l.expires_at>now()
      and not c.is_archived
      and private.cleanma_standalone_product_quantity(l.company_id,'branded_client_portal')>0
      and extract(day from report_month)=1
      and report_month >= (date_trunc('month', now() at time zone 'Europe/London') - interval '24 months')::date
      and report_month <= date_trunc('month', now() at time zone 'Europe/London')::date
  ), visits as (
    select v.id, v.title, v.scheduled_date, v.status
    from authorised a
    join private.cleanma_standalone_portal_visits v on v.company_id=a.company_id and v.customer_id=a.client_id
    where v.scheduled_date>=a.from_at and v.scheduled_date<a.to_at
    order by v.scheduled_date, v.id
    limit 501
  )
  select jsonb_build_object(
    'customer', a.name,
    'brand', a.company_name,
    'month', to_char(report_month,'YYYY-MM'),
    'over_limit', (select count(*)>500 from visits),
    'visits', case when (select count(*)>500 from visits) then '[]'::jsonb else coalesce(
      (select jsonb_agg(jsonb_build_object('title',title,'scheduled_date',scheduled_date,'status',status)
        order by scheduled_date,id) from visits), '[]'::jsonb) end
  ) from authorised a;
$$;
