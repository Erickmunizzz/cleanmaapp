-- Owner-only standalone branch analytics and planning. No status or rota mutations.
create function private.cleanma_branch_control_company()
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare company uuid := private.get_my_company_id();
begin
  if company is null or not private.is_company_owner(company)
    or coalesce(private.company_addon_quantity_unchecked(company,'advanced_multibranch'),0)<1
  then raise exception 'Active Multi-branch owner required.' using errcode='42501'; end if;
  return company;
end $$;
revoke all on function private.cleanma_branch_control_company() from public, anon, authenticated;

create function public.cleanma_branch_control_overview()
returns jsonb language sql stable security definer set search_path = '' as $$
  with actor as (select private.cleanma_branch_control_company() company),
  enabled as (
    select b.id,b.name,b.company_id
    from actor a join private.cleanma_branches b on b.company_id=a.company
    where private.cleanma_branch_enabled(a.company,b.id)
  ), span as (
    select date_trunc('day',now() at time zone 'Europe/London') london_today
  ), jobs as (
    select v.branch_id,j.status,j.scheduled_date,j.duration_minutes,j.check_in_at,j.check_out_at
    from enabled b join private.cleanma_branch_visits v on v.branch_id=b.id and v.company_id=b.company_id
    join public.jobs j on j.id=v.job_id and j.company_id=b.company_id cross join span
    where j.scheduled_date >= (span.london_today - interval '7 days') at time zone 'Europe/London'
      and j.scheduled_date < (span.london_today + interval '7 days') at time zone 'Europe/London'
  ), facts as (
    select j.branch_id,
      count(*) filter(where j.scheduled_date >= now() and j.status='scheduled') upcoming,
      coalesce(sum(j.duration_minutes) filter(where j.scheduled_date>=now() and j.status='scheduled'),0) scheduled_minutes,
      count(*) filter(where j.scheduled_date>=now() and j.status='scheduled' and j.duration_minutes is null) unknown_duration,
      count(*) filter(where j.scheduled_date < span.london_today at time zone 'Europe/London' and j.status='completed') completed,
      count(*) filter(where j.scheduled_date < span.london_today at time zone 'Europe/London' and j.status='completed'
        and j.check_in_at is not null and j.check_out_at > j.check_in_at) attended
    from jobs j cross join span group by j.branch_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',b.id,'name',b.name,
    'teams',(select count(*) from private.cleanma_branch_teams t where t.branch_id=b.id),
    'upcoming',coalesce(f.upcoming,0),'scheduled_minutes',coalesce(f.scheduled_minutes,0),
    'unknown_duration',coalesce(f.unknown_duration,0),'completed',coalesce(f.completed,0),
    'attended',coalesce(f.attended,0)
  ) order by b.name,b.id),'[]'::jsonb)
  from enabled b left join facts f on f.branch_id=b.id;
$$;

-- Private franchise agreement register. Recorded rates are not invoices,
-- automated deductions, access grants or franchisee accounts.
create table private.cleanma_branch_franchises (
  branch_id uuid primary key,
  company_id uuid not null,
  operator_name text not null check(length(btrim(operator_name)) between 1 and 120),
  agreement_ref text not null default '' check(length(agreement_ref)<=120),
  monthly_fee_pence bigint check(monthly_fee_pence between 0 and 100000000),
  royalty_basis_points integer check(royalty_basis_points between 0 and 10000),
  agreement_status text not null check(agreement_status in ('proposed','active','ended')),
  effective_from date not null,
  updated_at timestamptz not null default now(),
  foreign key(company_id,branch_id) references private.cleanma_branches(company_id,id) on delete cascade
);
alter table private.cleanma_branch_franchises enable row level security;
revoke all on private.cleanma_branch_franchises from public,anon,authenticated;

create function public.cleanma_branch_franchise_read(target_branch uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare company uuid := private.cleanma_require_branch(target_branch,true);
begin
  return (select jsonb_build_object('operator_name',f.operator_name,'agreement_ref',f.agreement_ref,
    'monthly_fee_pence',f.monthly_fee_pence,'royalty_basis_points',f.royalty_basis_points,
    'agreement_status',f.agreement_status,'effective_from',f.effective_from)
    from private.cleanma_branch_franchises f where f.branch_id=target_branch and f.company_id=company);
end $$;

create function public.cleanma_branch_franchise_save(target_branch uuid, operator_name text, agreement_ref text,
  monthly_fee_pence bigint, royalty_basis_points integer, agreement_status text, effective_from date)
returns boolean language plpgsql security definer set search_path = '' as $$
declare company uuid := private.cleanma_require_branch(target_branch,true);
begin
  if effective_from is null or effective_from not between date '2000-01-01' and date '2200-01-01'
  then raise exception 'Choose a valid agreement start date.' using errcode='22023'; end if;
  insert into private.cleanma_branch_franchises as f(branch_id,company_id,operator_name,agreement_ref,monthly_fee_pence,
    royalty_basis_points,agreement_status,effective_from)
  values(target_branch,company,btrim(operator_name),coalesce(btrim(agreement_ref),''),monthly_fee_pence,
    royalty_basis_points,agreement_status,effective_from)
  on conflict(branch_id) do update set operator_name=excluded.operator_name,agreement_ref=excluded.agreement_ref,
    monthly_fee_pence=excluded.monthly_fee_pence,royalty_basis_points=excluded.royalty_basis_points,
    agreement_status=excluded.agreement_status,effective_from=excluded.effective_from,updated_at=now()
    where f.company_id=excluded.company_id;
  return found;
end $$;

create function public.cleanma_branch_route_stops(target_branch uuid, route_day date)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare company uuid := private.cleanma_require_branch(target_branch,true);
declare uk_today date := (now() at time zone 'Europe/London')::date;
declare stops jsonb;
begin
  if route_day is null or route_day<uk_today or route_day>uk_today+30 then
    raise exception 'Choose a UK date within the next 30 days.' using errcode='22023';
  end if;
  select coalesce(jsonb_agg(to_jsonb(s) order by s.scheduled_date,s.id),'[]'::jsonb) into stops from (
    select j.id,j.title,j.scheduled_date,j.staff_id,c.name as customer,s.name as cleaner,
      case when j.site_latitude between -90 and 90 and j.site_longitude between -180 and 180 then j.site_latitude
        when c.site_latitude between -90 and 90 and c.site_longitude between -180 and 180
          and not exists(select 1 from public.client_locations l where l.company_id=c.company_id and l.customer_id=c.id) then c.site_latitude end as latitude,
      case when j.site_latitude between -90 and 90 and j.site_longitude between -180 and 180 then j.site_longitude
        when c.site_latitude between -90 and 90 and c.site_longitude between -180 and 180
          and not exists(select 1 from public.client_locations l where l.company_id=c.company_id and l.customer_id=c.id) then c.site_longitude end as longitude
    from private.cleanma_branch_visits v join public.jobs j on j.company_id=v.company_id and j.id=v.job_id
    join public.clients c on c.company_id=j.company_id and c.id=j.client_id and not c.is_archived
    join public.staff s on s.company_id=j.company_id and s.id=j.staff_id and s.is_active
    where v.company_id=company and v.branch_id=target_branch and j.status='scheduled'
      and j.scheduled_date >= route_day::timestamp at time zone 'Europe/London'
      and j.scheduled_date < (route_day+1)::timestamp at time zone 'Europe/London'
    order by j.scheduled_date,j.id limit 301
  ) s;
  return jsonb_build_object('over_limit',jsonb_array_length(stops)>300,
    'stops',case when jsonb_array_length(stops)>300 then '[]'::jsonb else stops end);
end $$;
revoke all on function public.cleanma_branch_control_overview(), public.cleanma_branch_franchise_read(uuid),
  public.cleanma_branch_franchise_save(uuid,text,text,bigint,integer,text,date),public.cleanma_branch_route_stops(uuid,date)
  from public, anon,authenticated;
grant execute on function public.cleanma_branch_control_overview(),public.cleanma_branch_franchise_read(uuid),
  public.cleanma_branch_franchise_save(uuid,text,text,bigint,integer,text,date),public.cleanma_branch_route_stops(uuid,date)
  to authenticated;
