-- DNS-free branding via tenant-specific labels on the existing CleanMa URL.
begin;

create table private.cleanma_portal_url_names (
  name text primary key check (length(name) between 3 and 48 and name ~ '^[a-z][a-z0-9]*(-[a-z0-9]+)*$'),
  company_id uuid not null references public.companies(id) on delete cascade,
  is_current boolean not null default false
);
create unique index cleanma_one_current_portal_url_name
  on private.cleanma_portal_url_names(company_id) where is_current;
create index cleanma_portal_url_names_by_company on private.cleanma_portal_url_names(company_id);

create table private.cleanma_named_portal_links (
  link_id uuid primary key references private.cleanma_standalone_portal_links(link_id) on delete cascade,
  name text not null references private.cleanma_portal_url_names(name) on delete cascade
);
alter table private.cleanma_portal_url_names enable row level security;
alter table private.cleanma_named_portal_links enable row level security;
revoke all on private.cleanma_portal_url_names, private.cleanma_named_portal_links from public, anon, authenticated;

create function public.cleanma_portal_url_name()
returns text language plpgsql stable security definer set search_path = '' as $$
declare company uuid := private.cleanma_require_standalone_product('branded_client_portal');
begin
  return (select n.name from private.cleanma_portal_url_names n where n.company_id=company and n.is_current);
end;
$$;

create function public.cleanma_set_portal_url_name(url_name text)
returns text language plpgsql security definer set search_path = '' as $$
declare company uuid := private.cleanma_require_standalone_product('branded_client_portal');
  requested text := lower(btrim(url_name));
begin
  if requested is null or length(requested) not between 3 and 48
    or requested !~ '^[a-z][a-z0-9]*(-[a-z0-9]+)*$'
    or requested like 'cleanma%'
    or requested in ('admin','api','app','billing','checkout','client-portal','help','login','logout','payments','portal','secure','signin','signup','staff','status','support','system','www') then
    raise exception 'Choose a URL name starting with a letter, using 3 to 48 letters, numbers or single hyphens.' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(company::text, 992201));
  if not exists (select 1 from private.cleanma_portal_url_names n where n.company_id=company and n.name=requested) then
    if (select count(*) from private.cleanma_portal_url_names n where n.company_id=company) >= 10 then
      raise exception 'This company has reached its reserved URL-name limit.' using errcode='22023';
    end if;
    insert into private.cleanma_portal_url_names(name,company_id) values(requested,company)
      on conflict(name) do nothing;
    if not found then raise exception 'That URL name is not available.' using errcode='23505'; end if;
  end if;
  update private.cleanma_portal_url_names n set is_current=false where n.company_id=company and n.is_current and n.name<>requested;
  update private.cleanma_portal_url_names n set is_current=true where n.company_id=company and n.name=requested;
  return requested;
end;
$$;

create function public.cleanma_issue_named_portal_link(customer uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare company uuid := private.cleanma_require_standalone_product('branded_client_portal');
  named_value text; access_token uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(company::text, 992201));
  select n.name into named_value from private.cleanma_portal_url_names n where n.company_id=company and n.is_current;
  -- Existing owner, active-customer, token and expiry rules remain authoritative.
  access_token:=public.cleanma_standalone_portal_issue_link(customer);
  if named_value is not null then
    insert into private.cleanma_named_portal_links(link_id,name)
      select l.id,named_value from public.client_portal_links l where l.token=access_token and l.company_id=company;
    if not found then raise exception 'Unable to bind the portal link.' using errcode='42501'; end if;
  end if;
  return jsonb_build_object('token',access_token,'brand',named_value);
end;
$$;

create function public.cleanma_read_named_portal(access_token uuid, url_name text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select public.read_client_portal(access_token)
  from public.client_portal_links l
  join private.cleanma_named_portal_links a on a.link_id=l.id
  join private.cleanma_portal_url_names n on n.name=a.name and n.company_id=l.company_id
  where l.token=access_token and a.name=url_name and l.revoked_at is null and l.expires_at>now();
$$;

revoke all on function public.cleanma_portal_url_name(),public.cleanma_set_portal_url_name(text),
  public.cleanma_issue_named_portal_link(uuid),public.cleanma_read_named_portal(uuid,text) from public,anon,authenticated;
grant execute on function public.cleanma_portal_url_name(),public.cleanma_set_portal_url_name(text),
  public.cleanma_issue_named_portal_link(uuid) to authenticated;
grant execute on function public.cleanma_read_named_portal(uuid,text) to anon,authenticated;
commit;
