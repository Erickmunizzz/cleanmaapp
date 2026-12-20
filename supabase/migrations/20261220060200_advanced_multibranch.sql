-- Depends on 20261220060000: private.company_addon_quantity_unchecked(uuid,text).
-- Guests deliberately have no Owner/Cleaner profile. Only these checked RPCs see private branch data.
begin;

create table private.cleanma_branches (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 100),
  created_at timestamptz not null default clock_timestamp(),
  unique (company_id,id), unique(company_id,name)
);
create index cleanma_branches_capacity on private.cleanma_branches(company_id,created_at,id);
create table private.cleanma_branch_teams (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references private.cleanma_branches(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 100),
  unique (branch_id,id), unique(branch_id,name)
);
create table private.cleanma_branch_managers (
  branch_id uuid not null references private.cleanma_branches(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (branch_id,user_id)
);
create index cleanma_branch_managers_actor on private.cleanma_branch_managers(user_id,branch_id);
create table private.cleanma_branch_customers (
  company_id uuid not null,
  branch_id uuid not null,
  customer_id uuid not null,
  primary key (branch_id,customer_id), unique(company_id,customer_id),
  foreign key (company_id,branch_id) references private.cleanma_branches(company_id,id) on delete cascade,
  foreign key (company_id,customer_id) references public.clients(company_id,id) on delete cascade
);
create table private.cleanma_branch_roster (
  company_id uuid not null,
  branch_id uuid not null,
  team_id uuid not null,
  staff_id uuid not null,
  primary key (team_id,staff_id),
  foreign key (company_id,branch_id) references private.cleanma_branches(company_id,id) on delete cascade,
  foreign key (branch_id,team_id) references private.cleanma_branch_teams(branch_id,id) on delete cascade,
  foreign key (company_id,staff_id) references public.staff(company_id,id) on delete cascade
);
create table private.cleanma_branch_visits (
  company_id uuid not null,
  branch_id uuid not null,
  team_id uuid not null,
  job_id uuid primary key,
  foreign key (company_id,branch_id) references private.cleanma_branches(company_id,id) on delete cascade,
  foreign key (branch_id,team_id) references private.cleanma_branch_teams(branch_id,id) on delete cascade,
  foreign key (company_id,job_id) references public.jobs(company_id,id) on delete cascade
);
create index cleanma_branch_visits_scope on private.cleanma_branch_visits(branch_id,team_id,job_id);
alter table private.cleanma_branches enable row level security;
alter table private.cleanma_branch_teams enable row level security;
alter table private.cleanma_branch_managers enable row level security;
alter table private.cleanma_branch_customers enable row level security;
alter table private.cleanma_branch_roster enable row level security;
alter table private.cleanma_branch_visits enable row level security;
revoke all on private.cleanma_branches, private.cleanma_branch_teams, private.cleanma_branch_managers,
  private.cleanma_branch_customers, private.cleanma_branch_roster, private.cleanma_branch_visits from public,anon,authenticated;

-- Check verified account and lack of legacy role independently of the add-on.
create function private.cleanma_is_branch_guest(target uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from auth.users u
    where u.id=target and u.email_confirmed_at is not null and not u.is_anonymous
      and nullif(btrim(u.email),'') is not null
      and (u.banned_until is null or u.banned_until<=now()))
    and not exists (select 1 from public.profiles p where p.id=target)
    and not exists (select 1 from public.companies c where c.owner_user_id=target)
    and not exists (select 1 from public.staff s where s.profile_id=target)
$$;

create function private.cleanma_branch_enabled(company uuid, branch uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from (
      select b.id from private.cleanma_branches b where b.company_id=company order by b.created_at,b.id
      limit greatest(0,coalesce(private.company_addon_quantity_unchecked(company,'advanced_multibranch'),0))
    ) entitled where entitled.id=branch
  )
$$;

create function private.cleanma_require_branch(branch uuid, owners_only boolean default false)
returns uuid language plpgsql stable security definer set search_path = ''
as $$
declare company uuid;
begin
  select b.company_id into company from private.cleanma_branches b where b.id=branch;
  if company is null or auth.uid() is null or not (
    private.is_company_owner(company)
    or (not owners_only and private.cleanma_is_branch_guest(auth.uid()) and exists (
      select 1 from private.cleanma_branch_managers m where m.branch_id=branch and m.user_id=auth.uid()
    ))
  ) then raise exception 'Branch access denied.' using errcode='42501'; end if;
  if not private.cleanma_branch_enabled(company,branch) then
    raise exception 'This branch is not covered by an active add-on.' using errcode='42501';
  end if;
  return company;
end $$;

create function public.cleanma_branch_owner_overview()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare company uuid := private.get_my_company_id(); seats integer;
begin
  if company is null or not private.is_company_owner(company) then
    raise exception 'Owner access required.' using errcode='42501';
  end if;
  seats:=greatest(0,coalesce(private.company_addon_quantity_unchecked(company,'advanced_multibranch'),0));
  return jsonb_build_object('capacity',seats,
    'branches',coalesce((select jsonb_agg(jsonb_build_object(
      'id',b.id,'name',b.name,'enabled',private.cleanma_branch_enabled(company,b.id),
      'teams',(select count(*) from private.cleanma_branch_teams bt where bt.branch_id=b.id),
      'upcoming',(select count(*) from private.cleanma_branch_visits bv join public.jobs j
        on j.id=bv.job_id and j.company_id=bv.company_id
        where bv.branch_id=b.id and j.status='scheduled' and j.scheduled_date>=now())
    ) order by b.created_at,b.id) from private.cleanma_branches b where b.company_id=company),'[]'::jsonb),
    'customers',case when seats>0 then coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name) order by c.name,c.id)
      from public.clients c where c.company_id=company and not c.is_archived
        and not exists (select 1 from private.cleanma_branch_customers bc where bc.company_id=company and bc.customer_id=c.id)), '[]'::jsonb) else '[]'::jsonb end,
    'staff',case when seats>0 then coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'name',s.name) order by s.name,s.id)
      from public.staff s where s.company_id=company and s.is_active),'[]'::jsonb) else '[]'::jsonb end
  );
end $$;

create function public.cleanma_create_branch(branch_name text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare company uuid := private.get_my_company_id(); branch uuid;
begin
  if company is null or not private.is_company_owner(company) then
    raise exception 'Owner access required.' using errcode='42501';
  end if;
  perform 1 from public.companies c where c.id=company for update;
  if (select count(*) from private.cleanma_branches b where b.company_id=company)
       >= coalesce(private.company_addon_quantity_unchecked(company,'advanced_multibranch'),0) then
    raise exception 'No purchased branch slots are available.' using errcode='42501';
  end if;
  insert into private.cleanma_branches(company_id,name) values(company,btrim(branch_name)) returning id into branch;
  return branch;
end $$;

create function public.cleanma_my_managed_branches()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',b.id,'name',b.name) order by b.name,b.id),'[]'::jsonb)
  from private.cleanma_branch_managers m join private.cleanma_branches b on b.id=m.branch_id
  where m.user_id=auth.uid() and private.cleanma_is_branch_guest(auth.uid())
    and private.cleanma_branch_enabled(b.company_id,b.id)
$$;

create function public.cleanma_branch_owner_config(
  branch uuid, action text, target uuid default null, team uuid default null, label text default null)
returns void language plpgsql security definer set search_path = ''
as $$
declare company uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(branch::text, 426017));
  -- Revocation remains available to owners even if billing expires.
  if action='revoke_manager' then
    select b.company_id into company from private.cleanma_branches b where b.id=branch;
    if company is null or not private.is_company_owner(company) then
      raise exception 'Owner access required.' using errcode='42501';
    end if;
    delete from private.cleanma_branch_managers m where m.branch_id=branch and m.user_id=target;
    return;
  end if;
  company:=private.cleanma_require_branch(branch,true);
  case action
    when 'create_team' then
      insert into private.cleanma_branch_teams(branch_id,name) values(branch,btrim(label));
    when 'assign_customer' then
      if not exists (select 1 from public.clients c where c.id=target and c.company_id=company and not c.is_archived) then
        raise exception 'Choose an available customer from your company.' using errcode='22023';
      end if;
      insert into private.cleanma_branch_customers(company_id,branch_id,customer_id) values(company,branch,target)
        on conflict (branch_id,customer_id) do nothing;
    when 'unassign_customer' then
      delete from private.cleanma_branch_customers c where c.branch_id=branch and c.customer_id=target;
    when 'assign_staff' then
      if not exists (select 1 from public.staff s where s.id=target and s.company_id=company and s.is_active) then
        raise exception 'Choose an active staff member from your company.' using errcode='22023';
      end if;
      if not exists (select 1 from private.cleanma_branch_teams t where t.branch_id=branch and t.id=team) then
        raise exception 'Choose a team in this branch.' using errcode='22023';
      end if;
      insert into private.cleanma_branch_roster(company_id,branch_id,team_id,staff_id) values(company,branch,team,target)
        on conflict (team_id,staff_id) do nothing;
    when 'unassign_staff' then
      delete from private.cleanma_branch_roster s where s.branch_id=branch and s.team_id=team and s.staff_id=target;
    when 'grant_manager' then
      if not private.cleanma_is_branch_guest(target) then
        raise exception 'Use the ID of a verified, separate branch manager account.' using errcode='22023';
      end if;
      insert into private.cleanma_branch_managers(branch_id,user_id) values(branch,target) on conflict do nothing;
    else
      raise exception 'Unknown branch action.' using errcode='22023';
  end case;
end $$;

create function public.cleanma_branch_schedule(branch uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare company uuid := private.cleanma_require_branch(branch);
begin
  -- Explicit allowlist. Never return contact details, notes, payroll, geo, or full customer/staff rows.
  return jsonb_build_object(
    'customers',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name) order by c.name,c.id)
      from private.cleanma_branch_customers bc join public.clients c on c.id=bc.customer_id and c.company_id=bc.company_id
      where bc.branch_id=branch and not c.is_archived),'[]'::jsonb),
    'teams',coalesce((select jsonb_agg(jsonb_build_object('id',t.id,'name',t.name,'staff',coalesce(
      (select jsonb_agg(jsonb_build_object('id',s.id,'name',s.name) order by s.name,s.id)
       from private.cleanma_branch_roster r join public.staff s on s.id=r.staff_id and s.company_id=r.company_id and s.is_active
       where r.team_id=t.id),'[]'::jsonb)) order by t.name,t.id)
      from private.cleanma_branch_teams t where t.branch_id=branch),'[]'::jsonb),
    'visits',coalesce((select jsonb_agg(to_jsonb(v) order by v.scheduled_date,v.id) from
      (select j.id,j.title,j.scheduled_date,j.duration_minutes,j.status,c.name as customer,s.name as cleaner,t.name as team,
        j.client_id as customer_id,j.staff_id as staff_id,t.id as team_id
        from private.cleanma_branch_visits bv join public.jobs j on j.id=bv.job_id and j.company_id=company
        join private.cleanma_branch_customers bc on bc.branch_id=bv.branch_id and bc.customer_id=j.client_id
        join public.clients c on c.id=bc.customer_id and c.company_id=company and not c.is_archived
        join private.cleanma_branch_teams t on t.id=bv.team_id and t.branch_id=bv.branch_id
        join private.cleanma_branch_roster r on r.branch_id=bv.branch_id and r.team_id=t.id and r.staff_id=j.staff_id
        join public.staff s on s.id=r.staff_id and s.company_id=company and s.is_active
        where bv.branch_id=branch and j.scheduled_date >= now()-interval '14 days'
          and j.scheduled_date < now()+interval '90 days'
        order by j.scheduled_date,j.id limit 200) v),'[]'::jsonb),
    'managers',case when private.is_company_owner(company) then coalesce(
      (select jsonb_agg(m.user_id order by m.user_id) from private.cleanma_branch_managers m where m.branch_id=branch),'[]'::jsonb)
      else '[]'::jsonb end
  );
end $$;

create function public.cleanma_save_branch_visit(branch uuid, team uuid, customer uuid, cleaner uuid,
    visit_title text, starts_at timestamptz, minutes integer, existing_job uuid default null)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare company uuid; result_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(branch::text, 426017));
  company:=private.cleanma_require_branch(branch);
  if visit_title is null or length(btrim(visit_title)) not between 1 and 160 or
      starts_at is null or starts_at<=now() or starts_at>=now()+interval '90 days' or
      minutes is null or minutes not between 1 and 960 then
    raise exception 'Choose a title, a future time within 90 days, and a duration of 1 to 960 minutes.' using errcode='22023';
  end if;
  -- Membership and assignment are verified inside this transaction, not trusted from a picklist.
  perform 1 from private.cleanma_branch_customers bc join public.clients c on c.id=bc.customer_id and c.company_id=bc.company_id
    where bc.branch_id=branch and bc.customer_id=customer and not c.is_archived for share of bc,c;
  if not found then raise exception 'Choose a customer assigned to the branch.' using errcode='42501'; end if;
  perform 1 from private.cleanma_branch_roster r join public.staff s on s.id=r.staff_id and s.company_id=r.company_id
    where r.branch_id=branch and r.team_id=team and r.staff_id=cleaner and s.is_active for share of r,s;
  if not found then raise exception 'Choose a cleaner assigned to the branch team.' using errcode='42501'; end if;
  -- The legacy absence guard intentionally skips non-Owner actors. Enforce the same
  -- rule and lock here without granting a guest the Owner role or changing that guard.
  perform pg_advisory_xact_lock(hashtextextended(cleaner::text,748201));
  if exists (
    select 1 from public.staff_absences a where a.company_id=company and a.staff_id=cleaner and a.status='approved'
    and tstzrange(a.start_date::timestamp at time zone 'Europe/London',
      (a.end_date+1)::timestamp at time zone 'Europe/London','[)') && private.staff_shift_window(starts_at,minutes)
  ) then
    raise exception 'This cleaner has approved time off during the visit.' using errcode='23514';
  end if;
  if exists (select 1 from public.jobs j where j.company_id=company and j.staff_id=cleaner
    and j.id is distinct from existing_job and j.status in ('scheduled','in_progress')
    and private.staff_shift_window(j.scheduled_date,j.duration_minutes) && private.staff_shift_window(starts_at,minutes))
  then raise exception 'This cleaner already has a visit at the selected time.' using errcode='23514'; end if;
  if existing_job is null then
    insert into public.jobs(company_id,client_id,staff_id,title,scheduled_date,duration_minutes)
      values(company,customer,cleaner,btrim(visit_title),starts_at,minutes) returning id into result_id;
    insert into private.cleanma_branch_visits(company_id,branch_id,team_id,job_id) values(company,branch,team,result_id);
  else
    -- Do not re-scope legacy jobs or visits edited elsewhere to a different branch.
    update public.jobs j set client_id=customer,staff_id=cleaner,title=btrim(visit_title),
      scheduled_date=starts_at,duration_minutes=minutes
      from private.cleanma_branch_visits v where v.job_id=existing_job and v.branch_id=branch and j.id=v.job_id
      and j.company_id=company and j.status='scheduled' and j.check_in_at is null and j.scheduled_date>now()
      and exists (select 1 from private.cleanma_branch_customers x where x.branch_id=branch and x.customer_id=j.client_id)
      and exists (select 1 from private.cleanma_branch_roster x where x.branch_id=branch and x.team_id=v.team_id and x.staff_id=j.staff_id)
      returning j.id into result_id;
    if result_id is null then raise exception 'Only future scheduled visits in this branch can be edited.' using errcode='42501'; end if;
    update private.cleanma_branch_visits v set team_id=team where v.job_id=result_id and v.branch_id=branch;
  end if;
  return result_id;
end $$;

revoke all on function private.cleanma_is_branch_guest(uuid), private.cleanma_branch_enabled(uuid,uuid),
 private.cleanma_require_branch(uuid,boolean) from public,anon,authenticated;
revoke all on function public.cleanma_branch_owner_overview(), public.cleanma_create_branch(text),
 public.cleanma_my_managed_branches(),public.cleanma_branch_owner_config(uuid,text,uuid,uuid,text),
 public.cleanma_branch_schedule(uuid),public.cleanma_save_branch_visit(uuid,uuid,uuid,uuid,text,timestamptz,integer,uuid)
 from public,anon,authenticated;
grant execute on function public.cleanma_branch_owner_overview(), public.cleanma_create_branch(text),
 public.cleanma_my_managed_branches(),public.cleanma_branch_owner_config(uuid,text,uuid,uuid,text),
 public.cleanma_branch_schedule(uuid),public.cleanma_save_branch_visit(uuid,uuid,uuid,uuid,text,timestamptz,integer,uuid)
 to authenticated;

commit;

