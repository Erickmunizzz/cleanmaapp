-- Owner-only actuals and plans for Advanced Multi-branch. No existing rows,
-- jobs, wage records, subscriptions, or permissions are changed.
begin;

create table private.cleanma_branch_finance_entries (
  id uuid primary key,
  company_id uuid not null,
  branch_id uuid not null,
  entry_date date not null,
  kind text not null check (kind in ('revenue','labour','expense')),
  note text not null check (char_length(btrim(note)) between 1 and 160),
  direct_pence bigint,
  labour_minutes integer,
  hourly_rate_pence bigint,
  amount_pence bigint generated always as (
    case when kind='labour' then round(labour_minutes::numeric*hourly_rate_pence/60)::bigint
    else direct_pence end
  ) stored,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  voided_at timestamptz,
  voided_by uuid references auth.users(id) on delete set null,
  foreign key (company_id,branch_id) references private.cleanma_branches(company_id,id) on delete cascade,
  constraint cleanma_branch_finance_shape check (
    (kind='labour' and direct_pence is null and
      labour_minutes is not null and labour_minutes between 1 and 100000 and
      hourly_rate_pence is not null and hourly_rate_pence between 1 and 1000000 and amount_pence > 0)
    or
    (kind in ('revenue','expense') and direct_pence is not null and direct_pence between 1 and 1000000000
      and labour_minutes is null and hourly_rate_pence is null)
  )
);
create index cleanma_branch_finance_month_entries on private.cleanma_branch_finance_entries(company_id,entry_date,branch_id)
  where voided_at is null;
create index cleanma_branch_finance_detail_entries on private.cleanma_branch_finance_entries(company_id,branch_id,entry_date desc,created_at desc,id desc)
  where voided_at is null;

create table private.cleanma_branch_finance_months (
  company_id uuid not null,
  branch_id uuid not null,
  month_start date not null check (extract(day from month_start)=1),
  cost_budget_pence bigint check (cost_budget_pence between 0 and 1000000000),
  revenue_target_pence bigint check (revenue_target_pence between 0 and 1000000000),
  margin_target_bps integer check (margin_target_bps between 0 and 10000),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  primary key (company_id,branch_id,month_start),
  foreign key (company_id,branch_id) references private.cleanma_branches(company_id,id) on delete cascade
);
alter table private.cleanma_branch_finance_entries enable row level security;
alter table private.cleanma_branch_finance_months enable row level security;
revoke all on private.cleanma_branch_finance_entries, private.cleanma_branch_finance_months from public, anon, authenticated;

create function private.cleanma_finance_month(p_month date)
returns date language plpgsql immutable set search_path='' as $$
begin
  if p_month is null or p_month not between date '2000-01-01' and date '2199-12-01'
     or extract(day from p_month)<>1
  then raise exception 'Choose a valid month.' using errcode='22023'; end if;
  return p_month;
end $$;

create function private.cleanma_finance_scope(p_branch uuid)
returns uuid language plpgsql stable security definer set search_path='' as $$
declare owner_company uuid := private.cleanma_require_standalone_product('advanced_multibranch');
begin
  if p_branch is null or not private.cleanma_branch_enabled(owner_company,p_branch) then
    raise exception 'Financial branch access denied.' using errcode='42501';
  end if;
  return owner_company;
end $$;

create function private.cleanma_finance_lock(p_company uuid,p_branch uuid,p_month date)
returns void language sql set search_path='' as $$
  select pg_advisory_xact_lock(hashtextextended(concat(p_company,':',p_branch,':',p_month),61022));
$$;

create function public.cleanma_branch_financial_overview(p_month date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare owner_company uuid := private.cleanma_require_standalone_product('advanced_multibranch');
        month_start date := private.cleanma_finance_month(p_month);
        following_month date := (month_start+interval '1 month')::date;
begin
  return coalesce((
    with scope as (
      select b.id,b.name from private.cleanma_branches b
      where b.company_id=owner_company and private.cleanma_branch_enabled(owner_company,b.id)
    ),
    totals as (
      select e.branch_id,count(*) as entry_count,
        count(*) filter(where e.kind='revenue') as revenue_count,
        count(*) filter(where e.kind='labour') as labour_count,
        count(*) filter(where e.kind='expense') as expense_count,
        coalesce(sum(e.amount_pence) filter(where e.kind='revenue'),0) as revenue,
        coalesce(sum(e.amount_pence) filter(where e.kind='labour'),0) as labour,
        coalesce(sum(e.amount_pence) filter(where e.kind='expense'),0) as expense
      from private.cleanma_branch_finance_entries e join scope s on s.id=e.branch_id
      where e.company_id=owner_company and e.entry_date>=month_start and e.entry_date<following_month and e.voided_at is null
      group by e.branch_id
    )
    select jsonb_agg(jsonb_build_object(
      'branch_id',s.id,'branch_name',s.name,
      'entry_count',coalesce(t.entry_count,0),'revenue_count',coalesce(t.revenue_count,0),
      'labour_count',coalesce(t.labour_count,0),'expense_count',coalesce(t.expense_count,0),
      'revenue_pence',coalesce(t.revenue,0)::text,'labour_pence',coalesce(t.labour,0)::text,
      'expense_pence',coalesce(t.expense,0)::text,'cost_pence',(coalesce(t.labour,0)+coalesce(t.expense,0))::text,
      'cost_budget_pence',m.cost_budget_pence::text,'revenue_target_pence',m.revenue_target_pence::text,
      'margin_target_bps',m.margin_target_bps::text,'reviewed_at',m.reviewed_at,
      'net_pence',case when m.reviewed_at is not null then (coalesce(t.revenue,0)-coalesce(t.labour,0)-coalesce(t.expense,0))::text end,
      'margin_bps',case when m.reviewed_at is not null and t.revenue>0
        then round(10000*(t.revenue-t.labour-t.expense)/t.revenue)::text end
    ) order by s.name,s.id)
    from scope s
    left join totals t on t.branch_id=s.id
    left join private.cleanma_branch_finance_months m on m.company_id=owner_company and m.branch_id=s.id and m.month_start=p_month
  ),'[]'::jsonb);
end $$;

create function public.cleanma_branch_financial_entries(p_branch uuid,p_month date,p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare owner_company uuid := private.cleanma_finance_scope(p_branch);
        month_start date := private.cleanma_finance_month(p_month);
begin
  if p_offset is null or p_offset not between 0 and 100000
  then raise exception 'Choose a valid page.' using errcode='22023'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id',e.id,'entry_date',e.entry_date,'kind',e.kind,'note',e.note,'amount_pence',e.amount_pence::text,
      'labour_minutes',e.labour_minutes,'hourly_rate_pence',e.hourly_rate_pence::text
    ) order by e.entry_date desc,e.created_at desc,e.id desc)
    from (
      select r.id,r.entry_date,r.kind,r.note,r.amount_pence,r.labour_minutes,r.hourly_rate_pence,r.created_at
      from private.cleanma_branch_finance_entries r
      where r.company_id=owner_company and r.branch_id=p_branch and r.entry_date>=month_start
        and r.entry_date<(month_start+interval '1 month')::date and r.voided_at is null
      order by r.entry_date desc,r.created_at desc,r.id desc offset p_offset limit 30
    ) e
  ),'[]'::jsonb);
end $$;

create function public.cleanma_branch_financial_record(
  p_branch uuid,p_entry uuid,p_date date,p_kind text,p_note text,
  p_direct_pence bigint default null,p_labour_minutes integer default null,p_hourly_rate_pence bigint default null
)
returns uuid language plpgsql security definer set search_path='' as $$
declare owner_company uuid := private.cleanma_finance_scope(p_branch);
        month_start date;
        written uuid;
begin
  if p_entry is null or p_date is null or p_date not between date '2000-01-01' and (now() at time zone 'Europe/London')::date
     or p_note is null or char_length(btrim(p_note)) not between 1 and 160
  then raise exception 'Enter a valid name and a date that has already occurred.' using errcode='22023'; end if;
  if p_kind is null or not (
    (p_kind='labour' and p_direct_pence is null and p_labour_minutes is not null and p_labour_minutes between 1 and 100000
       and p_hourly_rate_pence is not null and p_hourly_rate_pence between 1 and 1000000
       and round(p_labour_minutes::numeric*p_hourly_rate_pence/60)>0)
    or (p_kind in ('revenue','expense') and p_direct_pence is not null and p_direct_pence between 1 and 1000000000
       and p_labour_minutes is null and p_hourly_rate_pence is null)
  ) then raise exception 'Enter positive recorded amounts or valid labour time and rate.' using errcode='22023'; end if;

  month_start:=date_trunc('month',p_date::timestamp)::date;
  perform private.cleanma_finance_lock(owner_company,p_branch,month_start);
  insert into private.cleanma_branch_finance_entries
    (id,company_id,branch_id,entry_date,kind,note,direct_pence,labour_minutes,hourly_rate_pence,created_by)
    values(p_entry,owner_company,p_branch,p_date,p_kind,btrim(p_note),p_direct_pence,p_labour_minutes,p_hourly_rate_pence,auth.uid())
    on conflict(id) do nothing returning id into written;
  if written is null then
    if not exists(select 1 from private.cleanma_branch_finance_entries e where e.id=p_entry and e.company_id=owner_company
      and e.branch_id=p_branch and e.entry_date=p_date and e.kind=p_kind and e.note=btrim(p_note) and e.voided_at is null
      and e.direct_pence is not distinct from p_direct_pence and e.labour_minutes is not distinct from p_labour_minutes
      and e.hourly_rate_pence is not distinct from p_hourly_rate_pence)
    then raise exception 'This entry request could not be reused.' using errcode='22023'; end if;
    return p_entry;
  end if;
  update private.cleanma_branch_finance_months m set reviewed_at=null,reviewed_by=null
    where m.company_id=owner_company and m.branch_id=p_branch and m.month_start=date_trunc('month',p_date::timestamp)::date;
  return written;
end $$;

create function public.cleanma_branch_financial_void(p_branch uuid,p_entry uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare owner_company uuid := private.cleanma_finance_scope(p_branch);
        selected_month date;
begin
  select date_trunc('month',e.entry_date::timestamp)::date into selected_month
    from private.cleanma_branch_finance_entries e
    where e.id=p_entry and e.company_id=owner_company and e.branch_id=p_branch and e.voided_at is null;
  if selected_month is null then return false; end if;
  perform private.cleanma_finance_lock(owner_company,p_branch,selected_month);
  update private.cleanma_branch_finance_entries e set voided_at=now(),voided_by=auth.uid()
    where e.id=p_entry and e.company_id=owner_company and e.branch_id=p_branch and e.voided_at is null;
  if not found then return false; end if;
  update private.cleanma_branch_finance_months m set reviewed_at=null,reviewed_by=null
    where m.company_id=owner_company and m.branch_id=p_branch and m.month_start=selected_month;
  return true;
end $$;

create function public.cleanma_branch_financial_plan(
  p_branch uuid,p_month date,p_cost_budget_pence bigint,p_revenue_target_pence bigint,p_margin_target_bps integer
)
returns void language plpgsql security definer set search_path='' as $$
declare owner_company uuid := private.cleanma_finance_scope(p_branch);
        selected_month date := private.cleanma_finance_month(p_month);
begin
  if (p_cost_budget_pence is not null and p_cost_budget_pence not between 0 and 1000000000)
    or (p_revenue_target_pence is not null and p_revenue_target_pence not between 0 and 1000000000)
    or (p_margin_target_bps is not null and p_margin_target_bps not between 0 and 10000)
  then raise exception 'Enter a valid GBP budget, target or margin percentage.' using errcode='22023'; end if;
  perform private.cleanma_finance_lock(owner_company,p_branch,selected_month);
  insert into private.cleanma_branch_finance_months (company_id,branch_id,month_start,cost_budget_pence,revenue_target_pence,margin_target_bps)
  values(owner_company,p_branch,selected_month,p_cost_budget_pence,p_revenue_target_pence,p_margin_target_bps)
  on conflict(company_id,branch_id,month_start) do update set
    cost_budget_pence=excluded.cost_budget_pence,revenue_target_pence=excluded.revenue_target_pence,margin_target_bps=excluded.margin_target_bps;
end $$;

create function public.cleanma_branch_financial_review(p_branch uuid,p_month date,p_complete boolean)
returns void language plpgsql security definer set search_path='' as $$
declare owner_company uuid := private.cleanma_finance_scope(p_branch);
        selected_month date := private.cleanma_finance_month(p_month);
begin
  if p_complete is null or (p_complete and selected_month>date_trunc('month',now() at time zone 'Europe/London')::date)
  then raise exception 'Future months cannot be reviewed as actuals.' using errcode='22023'; end if;
  perform private.cleanma_finance_lock(owner_company,p_branch,selected_month);
  insert into private.cleanma_branch_finance_months(company_id,branch_id,month_start,reviewed_at,reviewed_by)
    values(owner_company,p_branch,selected_month,case when p_complete then now() end,case when p_complete then auth.uid() end)
    on conflict(company_id,branch_id,month_start) do update set reviewed_at=excluded.reviewed_at,reviewed_by=excluded.reviewed_by;
end $$;

revoke all on function private.cleanma_finance_month(date),private.cleanma_finance_scope(uuid),private.cleanma_finance_lock(uuid,uuid,date) from public,anon,authenticated;
revoke all on function public.cleanma_branch_financial_overview(date),public.cleanma_branch_financial_entries(uuid,date,integer),
  public.cleanma_branch_financial_record(uuid,uuid,date,text,text,bigint,integer,bigint),
  public.cleanma_branch_financial_void(uuid,uuid),public.cleanma_branch_financial_plan(uuid,date,bigint,bigint,integer),
  public.cleanma_branch_financial_review(uuid,date,boolean) from public,anon,authenticated;
grant execute on function public.cleanma_branch_financial_overview(date),public.cleanma_branch_financial_entries(uuid,date,integer),
  public.cleanma_branch_financial_record(uuid,uuid,date,text,text,bigint,integer,bigint),
  public.cleanma_branch_financial_void(uuid,uuid),public.cleanma_branch_financial_plan(uuid,date,bigint,bigint,integer),
  public.cleanma_branch_financial_review(uuid,date,boolean) to authenticated;

commit;
