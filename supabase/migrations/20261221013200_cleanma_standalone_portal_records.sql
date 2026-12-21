-- Standalone portal visits are a client-facing record; they do not create
-- Cleaner shifts, payroll, finance or operational automation entries.
create table private.cleanma_standalone_portal_visits (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  customer_id uuid not null,
  title text not null check (length(btrim(title)) between 1 and 160),
  scheduled_date timestamptz not null,
  status text not null default 'scheduled' check (status in ('scheduled','completed')),
  foreign key(company_id,customer_id) references public.clients(company_id,id) on delete cascade
);
create index cleanma_standalone_portal_visit_customer on private.cleanma_standalone_portal_visits(company_id,customer_id,scheduled_date desc);
alter table private.cleanma_standalone_portal_visits enable row level security;
revoke all on private.cleanma_standalone_portal_visits from public,anon,authenticated;

-- Existing portal links retain their original expiry and authorization rules.
-- Marked links are product-specific and immediately stop working on expiry or
-- cancellation of the standalone subscription, even if the base stays active.
create table private.cleanma_standalone_portal_links (
  link_id uuid primary key references public.client_portal_links(id) on delete cascade
);
alter table private.cleanma_standalone_portal_links enable row level security;
revoke all on private.cleanma_standalone_portal_links from public,anon,authenticated;

create function public.cleanma_standalone_portal_overview()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare company uuid := private.cleanma_require_standalone_product('branded_client_portal');
begin
  return jsonb_build_object(
    'customers',coalesce((select jsonb_agg(to_jsonb(r) order by r.name,r.id) from (
      select id,name from public.clients where company_id=company and not is_archived
      order by name,id limit 500
    ) r),'[]'::jsonb),
    'visits',coalesce((select jsonb_agg(to_jsonb(r) order by r.scheduled_date desc,r.id) from (
      select v.id,v.customer_id,v.title,v.scheduled_date,v.status from private.cleanma_standalone_portal_visits v
      join public.clients c on c.company_id=v.company_id and c.id=v.customer_id and not c.is_archived
      where v.company_id=company order by v.scheduled_date desc,v.id limit 100
    ) r),'[]'::jsonb),
    'links',coalesce((select jsonb_agg(to_jsonb(r) order by r.expires_at desc,r.id) from (
      select l.id,l.client_id,l.expires_at from public.client_portal_links l
      join private.cleanma_standalone_portal_links p on p.link_id=l.id
      where l.company_id=company and l.revoked_at is null and l.expires_at>now()
      order by l.expires_at desc,l.id limit 100
    ) r),'[]'::jsonb)
  );
end;
$$;

create function public.cleanma_standalone_portal_issue_link(customer uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare company uuid := private.cleanma_require_standalone_product('branded_client_portal'); link uuid; token_out uuid;
begin
  if not exists (select 1 from public.clients c where c.company_id=company and c.id=customer and not c.is_archived) then
    raise exception 'Choose an active customer in your company.' using errcode='42501';
  end if;
  insert into public.client_portal_links(company_id,client_id)
    values(company,customer) returning id,token into link,token_out;
  insert into private.cleanma_standalone_portal_links(link_id) values(link);
  return token_out;
end;
$$;

create function public.cleanma_standalone_portal_revoke_link(link uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare company uuid := private.cleanma_standalone_verified_owner();
begin
  -- A verified owner can still revoke their own link after this product ends.
  update public.client_portal_links l set revoked_at=now()
    where l.id=link and l.company_id=company and l.revoked_at is null
      and exists (select 1 from private.cleanma_standalone_portal_links p where p.link_id=l.id);
  return found;
end;
$$;

create function public.cleanma_standalone_portal_add_visit(customer uuid, visit_title text, visit_time timestamptz)
returns uuid language plpgsql security definer set search_path = '' as $$
declare company uuid := private.cleanma_require_standalone_product('branded_client_portal'); visit uuid;
begin
  if not exists (select 1 from public.clients c where c.company_id=company and c.id=customer and not c.is_archived) then
    raise exception 'Choose an active customer in your company.' using errcode='42501';
  end if;
  if visit_title is null or length(btrim(visit_title)) not between 1 and 160 or visit_time is null
     or visit_time not between now()-interval '365 days' and now()+interval '365 days' then
    raise exception 'Enter a title and a date within one year of today.' using errcode='22023';
  end if;
  insert into private.cleanma_standalone_portal_visits(company_id,customer_id,title,scheduled_date)
    values(company,customer,btrim(visit_title),visit_time) returning id into visit;
  return visit;
end;
$$;

create function public.cleanma_standalone_portal_complete_visit(visit uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare company uuid := private.cleanma_require_standalone_product('branded_client_portal');
begin
  update private.cleanma_standalone_portal_visits v set status='completed'
    where v.id=visit and v.company_id=company and v.status='scheduled' and v.scheduled_date<=now();
  return found;
end;
$$;

revoke all on function public.cleanma_standalone_portal_overview(),public.cleanma_standalone_portal_issue_link(uuid),
  public.cleanma_standalone_portal_revoke_link(uuid),public.cleanma_standalone_portal_add_visit(uuid,text,timestamptz),
  public.cleanma_standalone_portal_complete_visit(uuid) from public,anon,authenticated;
grant execute on function public.cleanma_standalone_portal_overview(),public.cleanma_standalone_portal_issue_link(uuid),
  public.cleanma_standalone_portal_revoke_link(uuid),public.cleanma_standalone_portal_add_visit(uuid,text,timestamptz),
  public.cleanma_standalone_portal_complete_visit(uuid) to authenticated;

create or replace function public.read_client_portal(access_token uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'customer', c.name,
    'jobs', case when p.link_id is not null then coalesce((
      select jsonb_agg(to_jsonb(v) order by v.scheduled_date desc,v.id) from (
        select v.id,v.title,v.scheduled_date,v.status
        from private.cleanma_standalone_portal_visits v
        where v.company_id=l.company_id and v.customer_id=l.client_id
        order by v.scheduled_date desc,v.id limit 100
      ) v
    ),'[]'::jsonb) else coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', j.id, 'title', j.title,
        'scheduled_date', j.scheduled_date, 'status', j.status
      ) order by j.scheduled_date desc)
      from public.jobs j where j.company_id=l.company_id and j.client_id=l.client_id
    ),'[]'::jsonb) end,
    'branding', case when b.company_id is not null
      and private.company_addon_quantity_unchecked(l.company_id,'branded_client_portal')>0
      then jsonb_build_object('logo_data', b.logo_data, 'primary_color', b.primary_color, 'accent_color', b.accent_color)
      else null end
  )
  from public.client_portal_links l
  join public.clients c on c.company_id=l.company_id and c.id=l.client_id
  left join public.client_portal_branding b on b.company_id=l.company_id
  left join private.cleanma_standalone_portal_links p on p.link_id=l.id
  where l.token=access_token and l.revoked_at is null and l.expires_at>now()
    and (p.link_id is null or (
      not c.is_archived and private.cleanma_standalone_product_quantity(l.company_id,'branded_client_portal')>0
    ));
$$;
