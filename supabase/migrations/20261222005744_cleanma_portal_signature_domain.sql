-- Only a completed standalone visit can be acknowledged. A verified account
-- matching the owner-designated customer account email is additional to a live portal link.
create table private.cleanma_portal_acknowledgments (
  visit_id uuid primary key references private.cleanma_standalone_portal_visits(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  customer_id uuid not null,
  signer_id uuid references auth.users(id) on delete set null,
  signer_name text not null check (length(signer_name) between 2 and 120),
  visit_title text not null,
  scheduled_date timestamptz not null,
  statement_version text not null check (statement_version='service-receipt-v1'),
  signed_at timestamptz not null default now(),
  foreign key (company_id,customer_id) references public.clients(company_id,id) on delete cascade
);
create index cleanma_portal_ack_company_time on private.cleanma_portal_acknowledgments(company_id,signed_at desc,visit_id);
alter table private.cleanma_portal_acknowledgments enable row level security;
revoke all on private.cleanma_portal_acknowledgments from public,anon,authenticated;

create table private.cleanma_portal_signer_contacts (
  company_id uuid not null,
  customer_id uuid not null,
  email text not null,
  primary key(company_id,customer_id),
  foreign key (company_id,customer_id) references public.clients(company_id,id) on delete cascade
);
alter table private.cleanma_portal_signer_contacts enable row level security;
revoke all on private.cleanma_portal_signer_contacts from public,anon,authenticated;

create function public.cleanma_portal_set_signer_contact(p_customer uuid,p_email text)
returns boolean language plpgsql security definer set search_path='' as $$
declare c uuid:=private.cleanma_require_standalone_product('branded_client_portal');
        e text:=nullif(lower(btrim(p_email)),'');
begin
  perform 1 from public.clients n where n.company_id=c and n.id=p_customer and not n.is_archived for no key update;
  if not found then return false; end if;
  if e is null then
    delete from private.cleanma_portal_signer_contacts s where s.company_id=c and s.customer_id=p_customer;
  else
    if length(e)>254 or e !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' then return false; end if;
    insert into private.cleanma_portal_signer_contacts(company_id,customer_id,email) values(c,p_customer,e)
      on conflict (company_id,customer_id) do update set email=excluded.email;
  end if;
  return true;
end;
$$;

create function private.cleanma_portal_verified_signer(company uuid,customer uuid)
returns boolean language sql stable set search_path='' as $$
  select exists (
    select 1 from auth.users a join public.clients c on c.company_id=company and c.id=customer and not c.is_archived
    join private.cleanma_portal_signer_contacts s on s.company_id=c.company_id and s.customer_id=c.id
    where a.id=auth.uid() and a.email_confirmed_at is not null
      and not a.is_anonymous and (a.banned_until is null or a.banned_until<=now())
      and lower(btrim(a.email))=s.email
      and not exists (select 1 from public.profiles p where p.company_id=company and p.id=a.id)
  );
$$;
revoke all on function private.cleanma_portal_verified_signer(uuid,uuid) from public,anon,authenticated;

create function public.cleanma_portal_signature_view(p_token uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare l public.client_portal_links := private.cleanma_portal_interaction_link(p_token);
begin
  if l.id is null then return null; end if;
  if not private.cleanma_portal_verified_signer(l.company_id,l.client_id) then return jsonb_build_object('verified',false); end if;
  return jsonb_build_object('verified',true,'acknowledged',coalesce((
    select jsonb_object_agg(x.visit_id,x.signed_at) from (
      select a.visit_id,a.signed_at from private.cleanma_portal_acknowledgments a
      where a.company_id=l.company_id and a.customer_id=l.client_id
      order by a.signed_at desc,a.visit_id limit 100
    ) x
  ),'{}'::jsonb));
end;
$$;
create function public.cleanma_portal_acknowledge_visit(p_token uuid,p_visit uuid,p_name text,p_confirmed boolean)
returns text language plpgsql security definer set search_path='' as $$
declare l public.client_portal_links := private.cleanma_portal_interaction_link(p_token);
  v private.cleanma_standalone_portal_visits;
  signature text := btrim(coalesce(p_name,''));
begin
  if l.id is null then return 'unavailable'; end if;
  perform 1 from public.clients c where c.company_id=l.company_id and c.id=l.client_id and not c.is_archived for share;
  if not found or not private.cleanma_portal_verified_signer(l.company_id,l.client_id) then return 'unavailable'; end if;
  perform 1 from public.client_portal_links p where p.id=l.id
    and p.revoked_at is null and p.expires_at>clock_timestamp() for share;
  if not found or (private.cleanma_portal_interaction_link(p_token)).id is null then return 'unavailable'; end if;
  if p_confirmed is distinct from true or length(signature) not between 2 and 120 or signature ~ '[[:cntrl:]]' then return 'invalid'; end if;
  select pv.* into v from private.cleanma_standalone_portal_visits pv
   where pv.id=p_visit and pv.company_id=l.company_id and pv.customer_id=l.client_id
     and pv.scheduled_date<=now() and pv.status='completed' for share;
  if not found then return 'unavailable'; end if;
  insert into private.cleanma_portal_acknowledgments(visit_id,company_id,customer_id,signer_id,signer_name,visit_title,scheduled_date,statement_version)
    values (v.id,v.company_id,v.customer_id,auth.uid(),signature,v.title,v.scheduled_date,'service-receipt-v1')
  on conflict (visit_id) do nothing;
  return 'acknowledged';
end;
$$;
create function public.cleanma_portal_owner_acknowledgments(p_page integer default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare c uuid:=private.cleanma_require_standalone_product('branded_client_portal');
begin
  if p_page is null or p_page not between 0 and 5000 then raise exception 'Invalid page' using errcode='22023'; end if;
  return coalesce((select jsonb_agg(to_jsonb(x) order by x.signed_at desc,x.visit_id) from (
    select a.visit_id,a.visit_title,a.scheduled_date,a.signer_name,a.signed_at,n.name as customer
    from private.cleanma_portal_acknowledgments a join public.clients n on n.company_id=a.company_id and n.id=a.customer_id
    where a.company_id=c order by a.signed_at desc,a.visit_id limit 21 offset (p_page*20)
  ) x),'[]'::jsonb);
end;
$$;

-- A pending reservation does not block another tenant from proving ownership.
-- Only exclusively verified, time-bounded claims can resolve a portal.
create table private.cleanma_portal_domains (
  company_id uuid primary key references public.companies(id) on delete cascade,
  hostname text not null check (
    length(hostname)<=253 and hostname ~ '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.){2,}[a-z]{2,63}$'
    and hostname !~ '(^|\.)(cleanmaapp\.(com|online|store)|vercel\.app|supabase\.co|localhost|internal|local)$'
  ),
  challenge uuid not null default gen_random_uuid(),
  requested_at timestamptz not null default now(),
  verified_at timestamptz,
  verify_until timestamptz,
  check ((verified_at is null)=(verify_until is null))
);
create unique index cleanma_portal_domain_verified_unique on private.cleanma_portal_domains(hostname) where verified_at is not null;
alter table private.cleanma_portal_domains enable row level security;
revoke all on private.cleanma_portal_domains from public,anon,authenticated;

create function public.cleanma_portal_domain_get()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare c uuid:=private.cleanma_require_standalone_product('branded_client_portal');
begin
  return (select jsonb_build_object('hostname',d.hostname,'challenge',d.challenge,'active',coalesce(d.verify_until>now(),false),'verify_until',d.verify_until)
    from private.cleanma_portal_domains d where d.company_id=c);
end;
$$;
create function public.cleanma_portal_domain_save(p_hostname text)
returns boolean language plpgsql security definer set search_path='' as $$
declare c uuid:=private.cleanma_require_standalone_product('branded_client_portal');
begin
  if p_hostname is null then delete from private.cleanma_portal_domains d where d.company_id=c; return true; end if;
  insert into private.cleanma_portal_domains(company_id,hostname) values(c,lower(btrim(p_hostname)))
  on conflict (company_id) do update set hostname=excluded.hostname,challenge=gen_random_uuid(),requested_at=now(),verified_at=null,verify_until=null
  where private.cleanma_portal_domains.hostname<>excluded.hostname;
  return true;
end;
$$;
create function public.cleanma_portal_domain_verify(p_hostname text,p_challenge uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare c uuid;
begin
  -- Called only by operator verification automation after DNS TXT + ingress.
  perform pg_advisory_xact_lock(hashtextextended(p_hostname,0));
  select d.company_id into c from private.cleanma_portal_domains d
    where d.hostname=p_hostname and d.challenge=p_challenge for update;
  if not found or private.cleanma_standalone_product_quantity(c,'branded_client_portal')<=0 then return false; end if;
  update private.cleanma_portal_domains set verified_at=null,verify_until=null
    where hostname=p_hostname and verify_until<=now();
  if exists (select 1 from private.cleanma_portal_domains d where d.hostname=p_hostname and d.company_id<>c and d.verify_until>now()) then return false; end if;
  update private.cleanma_portal_domains set verified_at=now(),verify_until=now()+interval '7 days'
    where company_id=c and hostname=p_hostname and challenge=p_challenge;
  return found;
end;
$$;
create function public.cleanma_portal_domain_allows(p_hostname text,p_token uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from private.cleanma_portal_domains d
    where d.hostname=p_hostname and d.verify_until>now()
      and d.company_id=(private.cleanma_portal_interaction_link(p_token)).company_id);
$$;
revoke all on function public.cleanma_portal_signature_view(uuid),public.cleanma_portal_acknowledge_visit(uuid,uuid,text,boolean),
  public.cleanma_portal_owner_acknowledgments(integer),public.cleanma_portal_domain_get(),public.cleanma_portal_domain_save(text),
  public.cleanma_portal_domain_verify(text,uuid),public.cleanma_portal_domain_allows(text,uuid),
  public.cleanma_portal_set_signer_contact(uuid,text) from public,anon,authenticated;
grant execute on function public.cleanma_portal_signature_view(uuid),public.cleanma_portal_domain_allows(text,uuid) to anon,authenticated;
grant execute on function public.cleanma_portal_acknowledge_visit(uuid,uuid,text,boolean),public.cleanma_portal_owner_acknowledgments(integer),
  public.cleanma_portal_domain_get(),public.cleanma_portal_domain_save(text),public.cleanma_portal_set_signer_contact(uuid,text) to authenticated;
grant execute on function public.cleanma_portal_domain_verify(text,uuid) to service_role;
