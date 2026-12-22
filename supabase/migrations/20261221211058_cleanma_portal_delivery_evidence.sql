-- Standalone portal delivery is an explicit per-visit publication. It never
-- creates, edits or assigns an operational job, and never publishes internal
-- notes, employee details, GPS coordinates, file paths or raw checklist JSON.
create table private.cleanma_portal_delivery (
  visit_id uuid primary key references private.cleanma_standalone_portal_visits(id) on delete cascade,
  location_id uuid references public.client_locations(id) on delete set null,
  job_id uuid references public.jobs(id) on delete set null,
  task_labels text[] not null default '{}'::text[] check (cardinality(task_labels) <= 30)
);
alter table private.cleanma_portal_delivery enable row level security;
revoke all on table private.cleanma_portal_delivery from public,anon,authenticated;

create function private.cleanma_portal_completed_task_labels(p_items jsonb)
returns text[] language sql immutable set search_path = '' as $$
  select coalesce(array_agg(t.label order by t.label), '{}'::text[]) from (
    select distinct btrim(e.item->>'label') as label
    from jsonb_array_elements(case when jsonb_typeof(p_items)='array' then p_items else '[]'::jsonb end)
      with ordinality as e(item,ordinal)
    where e.ordinal<=150 and e.item->'done'='true'::jsonb and jsonb_typeof(e.item->'label')='string'
      and length(btrim(e.item->>'label')) between 1 and 160
    order by label limit 60
  ) t;
$$;
revoke all on function private.cleanma_portal_completed_task_labels(jsonb) from public,anon,authenticated;

create function private.cleanma_portal_delivery_options(p_visit uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare company uuid := private.cleanma_require_standalone_product('branded_client_portal');
        v private.cleanma_standalone_portal_visits%rowtype;
begin
  select pv.* into v from private.cleanma_standalone_portal_visits pv
  join public.clients c on c.id=pv.customer_id and c.company_id=pv.company_id and not c.is_archived
  where pv.id=p_visit and pv.company_id=company;
  if not found then raise exception 'Choose an active customer visit.' using errcode='42501'; end if;
  return jsonb_build_object(
    'selection', (select jsonb_build_object('location_id',d.location_id,'job_id',d.job_id,'task_labels',d.task_labels)
      from private.cleanma_portal_delivery d where d.visit_id=v.id),
    'locations', coalesce((
      select jsonb_agg(to_jsonb(s) order by s.label,s.id) from (
        select l.id, left(l.label,120) as label from public.client_locations l
        where l.company_id=v.company_id and l.customer_id=v.customer_id order by l.label,l.id limit 100
      ) s
    ),'[]'::jsonb),
    'jobs', coalesce((
      select jsonb_agg(to_jsonb(s) order by s.scheduled_date,s.id) from (
        select j.id,j.title,j.scheduled_date,j.status,private.cleanma_portal_completed_task_labels(j.checklist) as tasks
        from public.jobs j
        where j.company_id=v.company_id and j.client_id=v.customer_id
          and j.scheduled_date between v.scheduled_date-interval '48 hours' and v.scheduled_date+interval '48 hours'
        order by abs(extract(epoch from (j.scheduled_date-v.scheduled_date))),j.id limit 40
      ) s
    ),'[]'::jsonb)
  );
end;
$$;

create function private.cleanma_save_portal_delivery(p_visit uuid, p_location uuid, p_job uuid, p_task_labels text[])
returns boolean language plpgsql security definer set search_path = '' as $$
declare company uuid := private.cleanma_require_standalone_product('branded_client_portal');
        v private.cleanma_standalone_portal_visits%rowtype; allowed_tasks text[];
        requested text[] := coalesce(p_task_labels,'{}'::text[]);
begin
  select pv.* into v from private.cleanma_standalone_portal_visits pv
  join public.clients c on c.id=pv.customer_id and c.company_id=pv.company_id and not c.is_archived
  where pv.id=p_visit and pv.company_id=company;
  if not found then raise exception 'Choose an active customer visit.' using errcode='42501'; end if;
  if p_location is not null and not exists (
    select 1 from public.client_locations l where l.id=p_location and l.company_id=v.company_id and l.customer_id=v.customer_id
  ) then raise exception 'Choose a site belonging to this customer.' using errcode='42501'; end if;
  if p_job is not null then
    select private.cleanma_portal_completed_task_labels(j.checklist) into allowed_tasks from public.jobs j
    where j.id=p_job and j.company_id=v.company_id and j.client_id=v.customer_id
      and j.scheduled_date between v.scheduled_date-interval '48 hours' and v.scheduled_date+interval '48 hours';
    if not found then raise exception 'Choose a matching job for this customer and date.' using errcode='42501'; end if;
  end if;
  if cardinality(requested)>30 or array_ndims(requested)>1 or array_position(requested,null) is not null
    or not requested <@ coalesce(allowed_tasks,'{}'::text[]) then
    raise exception 'Choose up to 30 tasks already marked done in this job.' using errcode='22023'; end if;
  if p_location is null and p_job is null then
    delete from private.cleanma_portal_delivery where visit_id=v.id;
  else
    insert into private.cleanma_portal_delivery(visit_id,location_id,job_id,task_labels)
      values(v.id,p_location,p_job,array(select distinct a from unnest(requested) as x(a) order by a))
    on conflict (visit_id) do update set location_id=excluded.location_id,job_id=excluded.job_id,task_labels=excluded.task_labels;
  end if;
  return true;
end;
$$;

create function private.cleanma_read_portal_delivery(p_access_token uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce((
    select jsonb_agg(x.payload order by x.scheduled_date desc,x.id)
    from (
      select v.id,v.scheduled_date,
        jsonb_build_object(
          'visit_id',v.id,
          'location',case when s.id is not null then jsonb_build_object('id',s.id,'label',left(s.label,120)) end,
          'status',case when j.status in ('scheduled','in_progress','completed','cancelled') then j.status end,
          'proof',case when j.status='completed'
              and j.check_in_at is not null and j.check_out_at>=j.check_in_at and j.check_out_at<=now()
            then jsonb_build_object('check_in',j.check_in_at,'check_out',j.check_out_at)
          end,
          'completed_tasks',coalesce((
            select jsonb_agg(t.label order by t.label) from unnest(d.task_labels) as t(label)
            where t.label=any(private.cleanma_portal_completed_task_labels(j.checklist))
          ),'[]'::jsonb)
        ) as payload
      from (
        select pv.* from private.cleanma_standalone_portal_visits pv
        where pv.company_id=l.company_id and pv.customer_id=l.client_id
        order by pv.scheduled_date desc,pv.id limit 100
      ) v
      join private.cleanma_portal_delivery d on d.visit_id=v.id
      left join public.client_locations s on s.id=d.location_id and s.company_id=v.company_id and s.customer_id=v.customer_id
      left join public.jobs j on j.id=d.job_id and j.company_id=v.company_id and j.client_id=v.customer_id
        and j.scheduled_date between v.scheduled_date-interval '48 hours' and v.scheduled_date+interval '48 hours'
      where s.id is not null or j.id is not null
    ) x
  ),'[]'::jsonb)
  from public.client_portal_links l
  join private.cleanma_standalone_portal_links p on p.link_id=l.id
  join public.clients c on c.id=l.client_id and c.company_id=l.company_id and not c.is_archived
  where l.token=p_access_token and l.revoked_at is null and l.expires_at>now()
    and private.cleanma_standalone_product_quantity(l.company_id,'branded_client_portal')>0;
$$;

-- SQL-standard bodies resolve the qualified private function OID at creation,
-- so anon does not need USAGE on private. Keep private outside exposed schemas.
create function public.cleanma_portal_delivery_options(p_visit uuid)
returns jsonb language sql stable security invoker set search_path = ''
return private.cleanma_portal_delivery_options(p_visit);

create function public.cleanma_save_portal_delivery(p_visit uuid, p_location uuid, p_job uuid, p_task_labels text[])
returns boolean language sql security invoker set search_path = ''
return private.cleanma_save_portal_delivery(p_visit,p_location,p_job,p_task_labels);

create function public.cleanma_read_portal_delivery(p_access_token uuid)
returns jsonb language sql stable security invoker set search_path = ''
return private.cleanma_read_portal_delivery(p_access_token);

revoke all on function private.cleanma_portal_delivery_options(uuid),private.cleanma_save_portal_delivery(uuid,uuid,uuid,text[]),
  private.cleanma_read_portal_delivery(uuid),public.cleanma_portal_delivery_options(uuid),
  public.cleanma_save_portal_delivery(uuid,uuid,uuid,text[]),public.cleanma_read_portal_delivery(uuid) from public,anon,authenticated;
grant execute on function private.cleanma_portal_delivery_options(uuid),private.cleanma_save_portal_delivery(uuid,uuid,uuid,text[]),
  public.cleanma_portal_delivery_options(uuid),public.cleanma_save_portal_delivery(uuid,uuid,uuid,text[]) to authenticated;
grant execute on function private.cleanma_read_portal_delivery(uuid),public.cleanma_read_portal_delivery(uuid) to anon,authenticated;

-- Standalone customers can create a labelled service site without Starter.
-- Only the label is collected or eventually shared; raw addresses are not.
create function private.cleanma_add_portal_site(p_visit uuid,p_label text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare company uuid := private.cleanma_require_standalone_product('branded_client_portal');
        scoped_customer uuid; site_id uuid; safe_label text := btrim(p_label);
begin
  if safe_label is null or length(safe_label) not between 1 and 120 or safe_label ~ '[[:cntrl:]]' then
    raise exception 'Enter a site label within 120 characters.' using errcode='22023'; end if;
  select c.id into scoped_customer from private.cleanma_standalone_portal_visits v
    join public.clients c on c.id=v.customer_id and c.company_id=v.company_id and not c.is_archived
    where v.id=p_visit and v.company_id=company for update of c;
  if not found then raise exception 'Choose an active customer visit.' using errcode='42501'; end if;
  select s.id into site_id from public.client_locations s
    where s.company_id=company and s.customer_id=scoped_customer and lower(btrim(s.label))=lower(safe_label)
    order by s.id limit 1;
  if found then return site_id; end if;
  if (select count(*) from public.client_locations s where s.company_id=company and s.customer_id=scoped_customer)>=100 then
    raise exception 'This customer already has 100 sites.' using errcode='22023'; end if;
  insert into public.client_locations(company_id,customer_id,label)
    values(company,scoped_customer,safe_label) returning id into site_id;
  return site_id;
end;
$$;

create function public.cleanma_add_portal_site(p_visit uuid,p_label text)
returns uuid language sql security invoker set search_path = ''
return private.cleanma_add_portal_site(p_visit,p_label);

revoke all on function private.cleanma_add_portal_site(uuid,text),public.cleanma_add_portal_site(uuid,text) from public,anon,authenticated;
grant execute on function private.cleanma_add_portal_site(uuid,text),public.cleanma_add_portal_site(uuid,text) to authenticated;
