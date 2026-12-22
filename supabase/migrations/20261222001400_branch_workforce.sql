-- Owner-only staffing checks for Advanced Multi-branch. No background notifications or automatic reassignment.
begin;

create table private.cleanma_branch_visit_cover (
  job_id uuid primary key references private.cleanma_branch_visits(job_id) on delete cascade,
  company_id uuid not null,
  staff_id uuid not null,
  source_branch_id uuid not null,
  assigned_by uuid,
  assigned_at timestamptz not null default now(),
  foreign key (company_id,staff_id) references public.staff(company_id,id) on delete cascade
);
alter table private.cleanma_branch_visit_cover enable row level security;
revoke all on private.cleanma_branch_visit_cover from public, anon, authenticated;

create function private.cleanma_workforce_candidate_rows(scope_company uuid, destination uuid, destination_team uuid,
  visit_id uuid, current_staff uuid, starts_at timestamptz, minutes integer)
returns table(staff_id uuid, name text, source_id uuid, source_name text, cross_branch boolean, has_cleaner_account boolean)
language sql stable security definer set search_path = ''
as $$
  select distinct on (s.id) s.id, s.name, b.id, b.name, b.id<>destination,
    exists(select 1 from public.profiles p where p.id=s.profile_id and p.company_id=scope_company and p.role='cleaner' and p.is_active)
  from private.cleanma_branch_roster r
  join public.staff s on s.id=r.staff_id and s.company_id=r.company_id and s.is_active
  join private.cleanma_branches b on b.id=r.branch_id and b.company_id=r.company_id
  where r.company_id=scope_company and s.id is distinct from current_staff
    and ((r.branch_id=destination and r.team_id=destination_team)
      or (r.branch_id<>destination and private.cleanma_branch_enabled(scope_company,r.branch_id)))
    and not exists (
      select 1 from public.staff_absences a where a.company_id=scope_company and a.staff_id=s.id and a.status='approved'
      and tstzrange(a.start_date::timestamp at time zone 'Europe/London',
        (a.end_date+1)::timestamp at time zone 'Europe/London','[)') && private.staff_shift_window(starts_at,minutes)
    )
    and not exists (
      select 1 from public.jobs j where j.company_id=scope_company and j.staff_id=s.id and j.id<>visit_id
        and j.status in ('scheduled','in_progress')
        and (j.duration_minutes is null or j.duration_minutes>=0)
        and j.scheduled_date is not null
        and private.staff_shift_window(j.scheduled_date,j.duration_minutes) && private.staff_shift_window(starts_at,minutes)
    )
  order by s.id, (b.id<>destination), b.name, b.id
$$;

create function public.cleanma_branch_workforce(branch uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare company uuid := private.cleanma_require_branch(branch,true);
  local_monday timestamp := date_trunc('week',now() at time zone 'Europe/London');
  week_start timestamptz := local_monday at time zone 'Europe/London';
  week_end timestamptz := (local_monday+interval '7 days') at time zone 'Europe/London';
begin
  return jsonb_build_object(
    'week_start',week_start,
    'overdue',coalesce((
      select jsonb_agg(to_jsonb(v) order by v.scheduled_at desc,v.id) from (
        select j.id,j.title,j.scheduled_date as scheduled_at,s.name as assigned_name
        from private.cleanma_branch_visits b join public.jobs j on j.id=b.job_id and j.company_id=b.company_id
        left join public.staff s on s.id=j.staff_id and s.company_id=j.company_id
        where b.branch_id=branch and b.company_id=company and j.staff_id is not null
          and j.status='scheduled' and j.check_in_at is null and j.check_out_at is null
          and j.scheduled_date between now()-interval '7 days' and now()-interval '15 minutes'
        order by j.scheduled_date desc,j.id limit 100
      ) v
    ),'[]'::jsonb),
    'upcoming',coalesce((
      select jsonb_agg(to_jsonb(v) order by v.scheduled_at,v.id) from (
        select j.id,j.title,j.scheduled_date as scheduled_at,j.staff_id as assigned_id,
          s.name as assigned_name,t.name as team_name,j.duration_minutes,
          cb.name as cover_from
        from private.cleanma_branch_visits b join public.jobs j on j.id=b.job_id and j.company_id=b.company_id
        join private.cleanma_branch_customers bc on bc.branch_id=b.branch_id and bc.company_id=b.company_id and bc.customer_id=j.client_id
        join public.clients c on c.id=bc.customer_id and c.company_id=bc.company_id and not c.is_archived
        join private.cleanma_branch_teams t on t.id=b.team_id and t.branch_id=b.branch_id
        left join public.staff s on s.id=j.staff_id and s.company_id=j.company_id
        left join private.cleanma_branch_visit_cover co on co.job_id=j.id and co.staff_id=j.staff_id
        left join private.cleanma_branches cb on cb.id=co.source_branch_id and cb.company_id=b.company_id and cb.id<>b.branch_id
        where b.branch_id=branch and b.company_id=company and j.status='scheduled'
          and j.check_in_at is null and j.check_out_at is null and j.duration_minutes between 1 and 960
          and j.scheduled_date>now() and j.scheduled_date<now()+interval '14 days'
        order by j.scheduled_date,j.id limit 100
      ) v
    ),'[]'::jsonb),
    'overtime',coalesce((
      with confirmed as (
        select j.staff_id,range_agg(tstzrange(greatest(j.check_in_at,week_start),
          least(j.check_out_at,week_end),'[)')) as intervals
        from public.jobs j join public.staff s on s.id=j.staff_id and s.company_id=j.company_id
        where j.company_id=company and s.is_active and s.weekly_hours is not null
          and j.status='completed' and j.check_in_at<week_end and j.check_out_at>week_start
          and j.check_out_at>j.check_in_at and j.check_out_at<=now()
          and exists (select 1 from private.cleanma_branch_roster r
            where r.branch_id=branch and r.company_id=j.company_id and r.staff_id=j.staff_id)
        group by j.staff_id
      ), totals as (
        select q.staff_id,sum(extract(epoch from (upper(w.hours)-lower(w.hours))))/3600 as worked
        from confirmed q cross join lateral unnest(q.intervals) as w(hours)
        group by q.staff_id
      )
      select jsonb_agg(to_jsonb(v) order by v.excess desc,v.staff_id) from (
        select h.staff_id,s.name,round(h.worked,2) as worked_hours,s.weekly_hours as target_hours,
          round(h.worked-s.weekly_hours,2) as excess
        from totals h join public.staff s on s.id=h.staff_id and s.company_id=company
        where round(h.worked-s.weekly_hours,2)>0
        order by excess desc,h.staff_id limit 100
      ) v
    ),'[]'::jsonb)
  );
end
$$;

create function public.cleanma_branch_workforce_candidates(branch uuid, visit uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare company uuid := private.cleanma_require_branch(branch,true); target record;
begin
  select j.staff_id,j.scheduled_date,j.duration_minutes,b.team_id into target
  from private.cleanma_branch_visits b join public.jobs j on j.id=b.job_id and j.company_id=b.company_id
  join private.cleanma_branch_customers bc on bc.branch_id=b.branch_id and bc.company_id=b.company_id and bc.customer_id=j.client_id
  join public.clients c on c.id=bc.customer_id and c.company_id=bc.company_id and not c.is_archived
  where b.job_id=visit and b.branch_id=branch and b.company_id=company and j.status='scheduled'
    and j.check_in_at is null and j.check_out_at is null and j.duration_minutes between 1 and 960
    and j.scheduled_date>now() and j.scheduled_date<now()+interval '14 days';
  if not found then raise exception 'This visit is not available for replacement.' using errcode='42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(v) order by v.cross_branch,v.name,v.staff_id)
    from (select * from private.cleanma_workforce_candidate_rows(company,branch,target.team_id,visit,
      target.staff_id,target.scheduled_date,target.duration_minutes) order by cross_branch,name,staff_id limit 30) v),'[]'::jsonb);
end
$$;

create function public.cleanma_branch_assign_cover(branch uuid, visit uuid, expected_staff uuid, replacement uuid)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare company uuid; target record; selected record; saved uuid;
begin
  company:=private.cleanma_require_branch(branch,true);
  if replacement is null then raise exception 'Select a replacement.' using errcode='22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(branch::text,426017));
  perform pg_advisory_xact_lock(hashtextextended(replacement::text,748201));
  -- Same destination branch/staff lock order as ordinary branch scheduling.
  company:=private.cleanma_require_branch(branch,true);
  select j.staff_id,j.scheduled_date,j.duration_minutes,b.team_id into target
  from private.cleanma_branch_visits b join public.jobs j on j.id=b.job_id and j.company_id=b.company_id
  join private.cleanma_branch_customers bc on bc.branch_id=b.branch_id and bc.company_id=b.company_id and bc.customer_id=j.client_id
  join public.clients c on c.id=bc.customer_id and c.company_id=bc.company_id and not c.is_archived
  where b.job_id=visit and b.branch_id=branch and b.company_id=company and j.status='scheduled'
    and j.check_in_at is null and j.check_out_at is null and j.duration_minutes between 1 and 960
    and j.scheduled_date>clock_timestamp() and j.scheduled_date<now()+interval '14 days'
  for update of j for share of bc,c;
  if not found or target.staff_id is distinct from expected_staff then
    raise exception 'The visit changed or is no longer eligible. Refresh before choosing cover.' using errcode='40001';
  end if;
  select v.source_id,v.cross_branch into selected
  from private.cleanma_workforce_candidate_rows(company,branch,target.team_id,visit,
    target.staff_id,target.scheduled_date,target.duration_minutes) v where v.staff_id=replacement;
  if not found then raise exception 'This replacement is no longer available.' using errcode='23514'; end if;
  perform 1 from private.cleanma_branch_roster r join public.staff s
    on s.id=r.staff_id and s.company_id=r.company_id and s.is_active
  where r.staff_id=replacement and r.company_id=company and r.branch_id=selected.source_id
    and (selected.cross_branch or r.team_id=target.team_id)
  for share of r,s;
  if not found then raise exception 'This replacement is no longer on the eligible roster.' using errcode='23514'; end if;
  update public.jobs j set staff_id=replacement
  where j.id=visit and j.company_id=company and j.scheduled_date>clock_timestamp() and j.status='scheduled'
    and j.check_in_at is null and j.check_out_at is null
  returning j.id into saved;
  if saved is null then raise exception 'The visit changed. Refresh and try again.' using errcode='40001'; end if;
  if selected.cross_branch then
    insert into private.cleanma_branch_visit_cover(job_id,company_id,staff_id,source_branch_id,assigned_by)
    values(saved,company,replacement,selected.source_id,auth.uid())
    on conflict(job_id) do update set staff_id=excluded.staff_id,source_branch_id=excluded.source_branch_id,
      assigned_by=excluded.assigned_by,assigned_at=now();
  else
    delete from private.cleanma_branch_visit_cover co where co.job_id=saved and co.company_id=company;
  end if;
  return saved;
end
$$;

revoke all on function private.cleanma_workforce_candidate_rows(uuid,uuid,uuid,uuid,uuid,timestamptz,integer)
  from public, anon, authenticated;
revoke all on function public.cleanma_branch_workforce(uuid),public.cleanma_branch_workforce_candidates(uuid,uuid),
  public.cleanma_branch_assign_cover(uuid,uuid,uuid,uuid) from public, anon, authenticated;
grant execute on function public.cleanma_branch_workforce(uuid),public.cleanma_branch_workforce_candidates(uuid,uuid),
  public.cleanma_branch_assign_cover(uuid,uuid,uuid,uuid) to authenticated;

-- Use the same manager/owner gate and payload. A confirmed temporary assignee is visible on this visit only.
create or replace function public.cleanma_branch_schedule(branch uuid)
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
        join public.staff s on s.id=j.staff_id and s.company_id=company and s.is_active
        where bv.branch_id=branch and (
          exists (select 1 from private.cleanma_branch_roster r where r.branch_id=bv.branch_id
            and r.team_id=t.id and r.staff_id=j.staff_id and r.company_id=bv.company_id)
          or exists (select 1 from private.cleanma_branch_visit_cover co
            where co.job_id=j.id and co.staff_id=j.staff_id and co.company_id=bv.company_id)
        ) and j.scheduled_date >= now()-interval '14 days'
          and j.scheduled_date < now()+interval '90 days'
        order by j.scheduled_date,j.id limit 200) v),'[]'::jsonb),
    'managers',case when private.is_company_owner(company) then coalesce(
      (select jsonb_agg(m.user_id order by m.user_id) from private.cleanma_branch_managers m where m.branch_id=branch),'[]'::jsonb)
      else '[]'::jsonb end
  );
end $$;

commit;
