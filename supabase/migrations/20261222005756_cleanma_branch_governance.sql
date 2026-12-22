-- Standalone branch governance. Existing manager memberships stay in place.
begin;
create table private.cleanma_manager_capabilities (
  branch_id uuid not null,
  user_id uuid not null,
  create_visits boolean not null default true,
  edit_visits boolean not null default true,
  submit_requests boolean not null default false,
  primary key(branch_id,user_id),
  foreign key(branch_id,user_id) references private.cleanma_branch_managers(branch_id,user_id) on delete cascade
);
create table private.cleanma_branch_approvals (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references private.cleanma_branches(id) on delete cascade,
  requester uuid not null,
  request_key uuid not null,
  kind text not null check(kind in ('expense','leave','change')),
  summary text not null check(length(summary) between 3 and 120),
  details text not null check(length(details) between 10 and 2500),
  amount_pence integer,
  leave_start date,
  leave_end date,
  status text not null default 'pending' check(status in ('pending','approved','declined')),
  decision_note text,
  decided_by uuid,
  decided_at timestamptz,
  created_at timestamptz not null default clock_timestamp(),
  unique(branch_id,requester,request_key),
  check((kind='expense' and amount_pence is not null and amount_pence between 1 and 10000000 and leave_start is null and leave_end is null)
    or (kind='leave' and amount_pence is null and leave_start is not null and leave_end is not null and leave_end-leave_start between 0 and 365)
    or (kind='change' and amount_pence is null and leave_start is null and leave_end is null)),
  check((status='pending' and decision_note is null and decided_by is null and decided_at is null)
    or (status<>'pending' and decided_by is not null and decided_at is not null and decision_note is not null and length(decision_note) between 3 and 500))
);
create index cleanma_branch_approval_list on private.cleanma_branch_approvals(branch_id,status,created_at,id);
create index cleanma_branch_approval_requester on private.cleanma_branch_approvals(branch_id,requester,created_at,id);
create table private.cleanma_branch_manager_log (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references private.cleanma_branches(id) on delete cascade,
  actor uuid not null,
  action text not null check(action in ('visit_created','visit_edited','approval_requested','approval_approved','approval_declined','permissions_changed')),
  subject uuid not null,
  occurred_at timestamptz not null default clock_timestamp()
);
create index cleanma_branch_manager_log_list on private.cleanma_branch_manager_log(branch_id,occurred_at desc,id);
alter table private.cleanma_manager_capabilities enable row level security;
alter table private.cleanma_branch_approvals enable row level security;
alter table private.cleanma_branch_manager_log enable row level security;
revoke all on table private.cleanma_manager_capabilities,private.cleanma_branch_approvals,private.cleanma_branch_manager_log from public,anon,authenticated;

create function private.cleanma_manager_rights(p_branch uuid,p_user uuid)
returns jsonb language sql stable set search_path = ''
as $$
  select coalesce((select jsonb_build_object(
    'create_visits',coalesce(c.create_visits,true),'edit_visits',coalesce(c.edit_visits,true),
    'submit_requests',coalesce(c.submit_requests,false))
  from private.cleanma_branch_managers m left join private.cleanma_manager_capabilities c using(branch_id,user_id)
  where m.branch_id=p_branch and m.user_id=p_user),'{"create_visits":false,"edit_visits":false,"submit_requests":false}'::jsonb);
$$;
revoke all on function private.cleanma_manager_rights(uuid,uuid) from public,anon,authenticated;

-- Preserve the existing shift creation/assignment/absence/overlap routine.
-- Strip direct API execute before exposing the same-signature checked wrapper.
alter function public.cleanma_save_branch_visit(uuid,uuid,uuid,uuid,text,timestamptz,integer,uuid) set schema private;
alter function private.cleanma_save_branch_visit(uuid,uuid,uuid,uuid,text,timestamptz,integer,uuid) rename to cleanma_save_branch_visit_original;
revoke all on function private.cleanma_save_branch_visit_original(uuid,uuid,uuid,uuid,text,timestamptz,integer,uuid) from public,anon,authenticated,service_role;

create function private.cleanma_save_branch_visit_checked(branch uuid, team uuid, customer uuid, cleaner uuid,
    visit_title text, starts_at timestamptz, minutes integer, existing_job uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare company uuid; is_owner boolean; rights jsonb; saved uuid; actor uuid := auth.uid();
begin
  perform pg_advisory_xact_lock(hashtextextended(branch::text,426017));
  company:=private.cleanma_require_branch(branch);
  is_owner:=private.is_company_owner(company);
  if not is_owner then
    rights:=private.cleanma_manager_rights(branch,actor);
    if not coalesce((rights->>(case when existing_job is null then 'create_visits' else 'edit_visits' end))::boolean,false) then
      raise exception 'This manager does not have permission to change the schedule.' using errcode='42501';
    end if;
  end if;
  saved:=private.cleanma_save_branch_visit_original(branch,team,customer,cleaner,visit_title,starts_at,minutes,existing_job);
  if not is_owner then
    insert into private.cleanma_branch_manager_log(branch_id,actor,action,subject)
      values(branch,actor,case when existing_job is null then 'visit_created' else 'visit_edited' end,saved);
  end if;
  return saved;
end; $$;
create function public.cleanma_save_branch_visit(branch uuid, team uuid, customer uuid, cleaner uuid,
    visit_title text, starts_at timestamptz, minutes integer, existing_job uuid default null)
returns uuid language sql security invoker set search_path = ''
return private.cleanma_save_branch_visit_checked(branch,team,customer,cleaner,visit_title,starts_at,minutes,existing_job);

create function private.cleanma_set_manager_permissions(p_branch uuid,p_manager uuid,p_create boolean,p_edit boolean,p_submit boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(p_branch::text,426017));
  perform private.cleanma_require_branch(p_branch,true);
  if p_create is null or p_edit is null or p_submit is null then
    raise exception 'Choose settings for each manager permission.' using errcode='22023';
  end if;
  if not exists(select 1 from private.cleanma_branch_managers m where m.branch_id=p_branch and m.user_id=p_manager) then
    raise exception 'Choose an existing manager assigned to this branch.' using errcode='42501';
  end if;
  insert into private.cleanma_manager_capabilities as current_cap(branch_id,user_id,create_visits,edit_visits,submit_requests)
    values(p_branch,p_manager,p_create,p_edit,p_submit) on conflict(branch_id,user_id) do update
    set create_visits=excluded.create_visits,edit_visits=excluded.edit_visits,submit_requests=excluded.submit_requests
    where (current_cap.create_visits,current_cap.edit_visits,current_cap.submit_requests)
      is distinct from (excluded.create_visits,excluded.edit_visits,excluded.submit_requests);
  if found then
    insert into private.cleanma_branch_manager_log(branch_id,actor,action,subject)
    values(p_branch,auth.uid(),'permissions_changed',p_manager);
  end if;
  return true;
end; $$;
create function public.cleanma_set_manager_permissions(p_branch uuid,p_manager uuid,p_create boolean,p_edit boolean,p_submit boolean)
returns boolean language sql security invoker set search_path = ''
return private.cleanma_set_manager_permissions(p_branch,p_manager,p_create,p_edit,p_submit);

create function private.cleanma_submit_branch_approval(p_branch uuid,p_key uuid,p_kind text,p_summary text,p_details text,
  p_amount integer,p_leave_start date,p_leave_end date)
returns uuid language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid(); company uuid; found_request private.cleanma_branch_approvals%rowtype;
  summary_text text := btrim(p_summary); detail_text text := btrim(p_details); result uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_branch::text,426017));
  company:=private.cleanma_require_branch(p_branch);
  if private.is_company_owner(company) or not coalesce((private.cleanma_manager_rights(p_branch,actor)->>'submit_requests')::boolean,false) then
    raise exception 'This account cannot submit approval requests for this branch.' using errcode='42501';
  end if;
  select a.* into found_request from private.cleanma_branch_approvals a
    where a.branch_id=p_branch and a.requester=actor and a.request_key=p_key;
  if found then
    if (found_request.kind,found_request.summary,found_request.details,found_request.amount_pence,found_request.leave_start,found_request.leave_end)
      is distinct from (p_kind,summary_text,detail_text,p_amount,p_leave_start,p_leave_end) then
      raise exception 'This reference has already been used for a different request.' using errcode='22023';
    end if;
    return found_request.id;
  end if;
  if p_key is null or summary_text is null or length(summary_text) not between 3 and 120
    or detail_text is null or length(detail_text) not between 10 and 2500
    or p_kind is null or p_kind not in ('expense','leave','change') then
    raise exception 'Include a title and enough details for the owner to decide.' using errcode='22023';
  end if;
  if (p_kind='expense' and (p_amount is null or p_amount not between 1 and 10000000 or p_leave_start is not null or p_leave_end is not null))
    or (p_kind='leave' and (p_amount is not null or p_leave_start is null or p_leave_end is null
      or p_leave_start < (now() at time zone 'Europe/London')::date or p_leave_start > (now() at time zone 'Europe/London')::date+730
      or p_leave_end-p_leave_start not between 0 and 365))
    or (p_kind='change' and (p_amount is not null or p_leave_start is not null or p_leave_end is not null)) then
    raise exception 'Check the claim amount or the proposed leave dates.' using errcode='22023';
  end if;
  if (select count(*) from private.cleanma_branch_approvals a
    where a.branch_id=p_branch and a.requester=actor and a.status='pending')>=20 then
    raise exception 'You have 20 requests waiting for a decision.' using errcode='22023';
  end if;
  insert into private.cleanma_branch_approvals(branch_id,requester,request_key,kind,summary,details,amount_pence,leave_start,leave_end)
    values(p_branch,actor,p_key,p_kind,summary_text,detail_text,p_amount,p_leave_start,p_leave_end) returning id into result;
  insert into private.cleanma_branch_manager_log(branch_id,actor,action,subject) values(p_branch,actor,'approval_requested',result);
  return result;
end; $$;
create function public.cleanma_submit_branch_approval(p_branch uuid,p_key uuid,p_kind text,p_summary text,p_details text,
  p_amount integer,p_leave_start date,p_leave_end date)
returns uuid language sql security invoker set search_path = ''
return private.cleanma_submit_branch_approval(p_branch,p_key,p_kind,p_summary,p_details,p_amount,p_leave_start,p_leave_end);

create function private.cleanma_decide_branch_approval(p_branch uuid,p_id uuid,p_decision text,p_reason text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare reason text := btrim(p_reason); actor uuid:=auth.uid();
begin
  perform pg_advisory_xact_lock(hashtextextended(p_branch::text,426017));
  perform private.cleanma_require_branch(p_branch,true);
  if p_decision is null or p_decision not in ('approved','declined') or reason is null or length(reason) not between 3 and 500 then
    raise exception 'Choose an outcome and add a short decision note.' using errcode='22023';
  end if;
  update private.cleanma_branch_approvals a set status=p_decision,decision_note=reason,decided_by=actor,decided_at=clock_timestamp()
    where a.branch_id=p_branch and a.id=p_id and a.status='pending' and a.requester<>actor;
  if not found then return false; end if;
  insert into private.cleanma_branch_manager_log(branch_id,actor,action,subject)
    values(p_branch,actor,'approval_'||p_decision,p_id);
  return true;
end; $$;
create function public.cleanma_decide_branch_approval(p_branch uuid,p_id uuid,p_decision text,p_reason text)
returns boolean language sql security invoker set search_path = ''
return private.cleanma_decide_branch_approval(p_branch,p_id,p_decision,p_reason);

create function private.cleanma_branch_governance(p_branch uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare company uuid := private.cleanma_require_branch(p_branch); actor uuid:=auth.uid(); is_owner boolean;
begin
  is_owner:=private.is_company_owner(company);
  return jsonb_build_object(
    'owner',is_owner,
    'permissions',case when is_owner then '{"create_visits":true,"edit_visits":true,"submit_requests":false}'::jsonb
      else private.cleanma_manager_rights(p_branch,actor) end,
    'managers',case when is_owner then coalesce((select jsonb_agg(jsonb_build_object('id',m.user_id,'permissions',private.cleanma_manager_rights(p_branch,m.user_id)) order by m.user_id)
      from private.cleanma_branch_managers m where m.branch_id=p_branch),'[]'::jsonb) else '[]'::jsonb end,
    'requests',coalesce((select jsonb_agg((to_jsonb(q)-'is_waiting') order by q.is_waiting desc,
      case when q.is_waiting then q.created_at end, q.created_at desc,q.id) from (
      select a.id,a.kind,a.summary,a.details,a.amount_pence,a.leave_start,a.leave_end,a.status,a.decision_note,a.decided_at,a.created_at,
        a.status='pending' as is_waiting,case when is_owner then a.requester end as requester
      from private.cleanma_branch_approvals a where a.branch_id=p_branch and (is_owner or a.requester=actor)
      order by is_waiting desc,case when a.status='pending' then a.created_at end,a.created_at desc,a.id limit 100
    ) q),'[]'::jsonb),
    'activity',case when is_owner then coalesce((select jsonb_agg(to_jsonb(q) order by q.occurred_at desc,q.id) from (
      select e.id,e.actor,e.action,e.subject,e.occurred_at from private.cleanma_branch_manager_log e where e.branch_id=p_branch
      order by e.occurred_at desc,e.id limit 100
    ) q),'[]'::jsonb) else '[]'::jsonb end
  );
end; $$;
create function public.cleanma_branch_governance(p_branch uuid)
returns jsonb language sql stable security invoker set search_path = ''
return private.cleanma_branch_governance(p_branch);

revoke all on function private.cleanma_save_branch_visit_checked(uuid,uuid,uuid,uuid,text,timestamptz,integer,uuid),
  public.cleanma_save_branch_visit(uuid,uuid,uuid,uuid,text,timestamptz,integer,uuid),
  private.cleanma_set_manager_permissions(uuid,uuid,boolean,boolean,boolean),public.cleanma_set_manager_permissions(uuid,uuid,boolean,boolean,boolean),
  private.cleanma_submit_branch_approval(uuid,uuid,text,text,text,integer,date,date),public.cleanma_submit_branch_approval(uuid,uuid,text,text,text,integer,date,date),
  private.cleanma_decide_branch_approval(uuid,uuid,text,text),public.cleanma_decide_branch_approval(uuid,uuid,text,text),
  private.cleanma_branch_governance(uuid),public.cleanma_branch_governance(uuid) from public,anon,authenticated;
grant execute on function private.cleanma_save_branch_visit_checked(uuid,uuid,uuid,uuid,text,timestamptz,integer,uuid),
  public.cleanma_save_branch_visit(uuid,uuid,uuid,uuid,text,timestamptz,integer,uuid),
  private.cleanma_set_manager_permissions(uuid,uuid,boolean,boolean,boolean),public.cleanma_set_manager_permissions(uuid,uuid,boolean,boolean,boolean),
  private.cleanma_submit_branch_approval(uuid,uuid,text,text,text,integer,date,date),public.cleanma_submit_branch_approval(uuid,uuid,text,text,text,integer,date,date),
  private.cleanma_decide_branch_approval(uuid,uuid,text,text),public.cleanma_decide_branch_approval(uuid,uuid,text,text),
  private.cleanma_branch_governance(uuid),public.cleanma_branch_governance(uuid) to authenticated;
commit;
