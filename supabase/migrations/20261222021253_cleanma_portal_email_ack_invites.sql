-- Passwordless receipt acknowledgment. This deliberately never inserts an Auth
-- user; proof of access to a designated email only grants one visit signature.
alter table private.cleanma_portal_acknowledgments
  add column verification_method text not null default 'account'
  check (verification_method in ('account','email_invite'));

create table private.cleanma_portal_email_ack_invites (
  id uuid primary key default gen_random_uuid(),
  visit_id uuid not null references private.cleanma_standalone_portal_visits(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  customer_id uuid not null,
  recipient text not null,
  proof_hash bytea not null check (octet_length(proof_hash)=32),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  invalidated_at timestamptz,
  foreign key(company_id,customer_id) references public.clients(company_id,id) on delete cascade
);
alter table private.cleanma_portal_email_ack_invites enable row level security;
revoke all on private.cleanma_portal_email_ack_invites from public,anon,authenticated;
create index cleanma_portal_invites_customer_time on private.cleanma_portal_email_ack_invites(company_id,customer_id,created_at desc);
create index cleanma_portal_invites_company_time on private.cleanma_portal_email_ack_invites(company_id,created_at desc);

create function public.cleanma_portal_ack_invite_recipient(p_visit uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare c uuid:=private.cleanma_require_standalone_product('branded_client_portal');
begin
  return (select jsonb_build_object('recipient',s.email,'signed_at',a.signed_at,'signer_name',a.signer_name,
    'verification_method',a.verification_method,'has_active_invite',exists(
      select 1 from private.cleanma_portal_email_ack_invites i where i.visit_id=v.id and i.company_id=v.company_id
        and i.invalidated_at is null and i.consumed_at is null and i.expires_at>now()
    )) from private.cleanma_standalone_portal_visits v
    join public.clients n on n.company_id=v.company_id and n.id=v.customer_id and not n.is_archived
    left join private.cleanma_portal_signer_contacts s on s.company_id=v.company_id and s.customer_id=v.customer_id
    left join private.cleanma_portal_acknowledgments a on a.visit_id=v.id and a.company_id=v.company_id and a.customer_id=v.customer_id
    where v.company_id=c and v.id=p_visit and v.status='completed' and v.scheduled_date<=now());
end;
$$;

create function public.cleanma_portal_ack_invite_reserve(p_actor uuid,p_visit uuid,p_recipient text,p_hash text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare c uuid; v private.cleanma_standalone_portal_visits; e text; i uuid;
        exp timestamptz:=now()+interval '24 hours';
begin
  select p.company_id into c from public.profiles p join auth.users u on u.id=p.id
    where p.id=p_actor and p.role='owner' and p.is_active and u.email_confirmed_at is not null
      and not u.is_anonymous and (u.banned_until is null or u.banned_until<=now());
  if c is null or private.cleanma_standalone_product_quantity(c,'branded_client_portal')<=0 then return null; end if;
  if p_hash is null or p_hash !~ '^[a-f0-9]{64}$' or p_recipient is null then return null; end if;
  perform pg_advisory_xact_lock(hashtextextended('portal-ack-invite:'||c::text,0));
  select pv.* into v from private.cleanma_standalone_portal_visits pv
    where pv.company_id=c and pv.id=p_visit and pv.status='completed' and pv.scheduled_date<=now();
  if not found then return null; end if;
  -- Match the contact that the owner actually saw in the Send confirmation.
  perform 1 from public.clients n where n.company_id=c and n.id=v.customer_id and not n.is_archived for no key update;
  if not found then return null; end if;
  select s.email into e from private.cleanma_portal_signer_contacts s where s.company_id=c and s.customer_id=v.customer_id;
  if e is null or e<>p_recipient or e !~ '^[a-z0-9.!#$%&''*+/=?^_`{|}~-]+@[a-z0-9.-]+[.][a-z]{2,63}$'
     or exists(select 1 from private.cleanma_portal_acknowledgments a where a.visit_id=v.id)
     or exists(select 1 from private.cleanma_portal_email_ack_invites a where a.company_id=c and a.visit_id=v.id and a.created_at>now()-interval '15 minutes')
     or (select count(*) from private.cleanma_portal_email_ack_invites a where a.company_id=c and a.customer_id=v.customer_id
         and a.created_at>now()-interval '24 hours')>=6
     or (select count(*) from private.cleanma_portal_email_ack_invites a where a.company_id=c and a.created_at>now()-interval '1 hour')>=20 then
    return null;
  end if;

  -- Never create or reuse a normal client portal link. A resend replaces the old
  -- visit invitation, without affecting any regular links or customer records.
  update private.cleanma_portal_email_ack_invites a set invalidated_at=now()
    where a.company_id=c and a.visit_id=v.id and a.invalidated_at is null and a.consumed_at is null;
  insert into private.cleanma_portal_email_ack_invites(company_id,customer_id,visit_id,recipient,proof_hash,expires_at)
    values(c,v.customer_id,v.id,e,decode(p_hash,'hex'),exp) returning id into i;
  return jsonb_build_object('id',i,'recipient',e);
end;
$$;

create function public.cleanma_portal_ack_invite_invalidate(p_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  update private.cleanma_portal_email_ack_invites i set invalidated_at=now()
    where i.id=p_id and i.consumed_at is null and i.invalidated_at is null;
  return found;
end;
$$;

create function public.cleanma_portal_ack_invite_revoke(p_visit uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare c uuid:=private.cleanma_require_standalone_product('branded_client_portal');
begin
  perform pg_advisory_xact_lock(hashtextextended('portal-ack-invite:'||c::text,0));
  update private.cleanma_portal_email_ack_invites i set invalidated_at=now()
    where i.company_id=c and i.visit_id=p_visit and i.invalidated_at is null and i.consumed_at is null;
  return found;
end;
$$;

-- A read may locate the exact invited visit, but never consumes the proof.
create function private.cleanma_portal_email_proof(p_invite uuid,p_secret text)
returns private.cleanma_portal_email_ack_invites language sql stable set search_path='' as $$
  select i.* from private.cleanma_portal_email_ack_invites i
    join public.clients c on c.company_id=i.company_id and c.id=i.customer_id and not c.is_archived
    join private.cleanma_portal_signer_contacts s on s.company_id=c.company_id and s.customer_id=c.id and s.email=i.recipient
    join private.cleanma_standalone_portal_visits v on v.id=i.visit_id and v.company_id=i.company_id and v.customer_id=i.customer_id
  where i.id=p_invite and i.invalidated_at is null and i.consumed_at is null and i.expires_at>now()
    and p_secret ~ '^[a-f0-9]{64}$' and i.proof_hash=sha256(convert_to(p_secret,'UTF8'))
    and v.status='completed' and v.scheduled_date<=now()
    and private.cleanma_standalone_product_quantity(i.company_id,'branded_client_portal')>0;
$$;
revoke all on function private.cleanma_portal_email_proof(uuid,text) from public,anon,authenticated;

create function public.cleanma_portal_ack_email_visit(p_invite uuid,p_secret text)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',v.id,'title',v.title,'scheduled_date',v.scheduled_date)
  from private.cleanma_portal_email_proof(p_invite,p_secret) i
  join private.cleanma_standalone_portal_visits v on v.id=i.visit_id and v.company_id=i.company_id and v.customer_id=i.customer_id
  where not exists(select 1 from private.cleanma_portal_acknowledgments a where a.visit_id=v.id);
$$;
create function public.cleanma_portal_ack_email_confirm(p_invite uuid,p_secret text,p_visit uuid,p_name text,p_consent boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare i private.cleanma_portal_email_ack_invites; v private.cleanma_standalone_portal_visits;
        typed text:=btrim(coalesce(p_name,''));
begin
  if p_consent is distinct from true or length(typed) not between 2 and 120 or typed ~ '[[:cntrl:]]' then return false; end if;
  i:=private.cleanma_portal_email_proof(p_invite,p_secret);
  if i.id is null or i.visit_id is distinct from p_visit then return false; end if;
  perform 1 from public.clients c where c.company_id=i.company_id and c.id=i.customer_id and not c.is_archived for share;
  if not found then return false; end if;
  perform 1 from private.cleanma_portal_email_ack_invites a where a.id=i.id and a.consumed_at is null
    and a.invalidated_at is null and a.expires_at>clock_timestamp() for update;
  if not found then return false; end if;
  if (private.cleanma_portal_email_proof(p_invite,p_secret)).id is null then return false; end if;
  select pv.* into v from private.cleanma_standalone_portal_visits pv
    where pv.id=i.visit_id and pv.company_id=i.company_id and pv.customer_id=i.customer_id and pv.status='completed' for share;
  if not found then return false; end if;
  insert into private.cleanma_portal_acknowledgments(visit_id,company_id,customer_id,signer_id,signer_name,visit_title,scheduled_date,statement_version,verification_method)
    values(v.id,v.company_id,v.customer_id,null,typed,v.title,v.scheduled_date,'service-receipt-v1','email_invite')
    on conflict (visit_id) do nothing;
  if not found then return false; end if;
  update private.cleanma_portal_email_ack_invites set consumed_at=now() where id=i.id;
  return true;
end;
$$;

revoke all on function public.cleanma_portal_ack_invite_recipient(uuid),public.cleanma_portal_ack_invite_revoke(uuid),public.cleanma_portal_ack_invite_reserve(uuid,uuid,text,text),
  public.cleanma_portal_ack_invite_invalidate(uuid),public.cleanma_portal_ack_email_visit(uuid,text),
  public.cleanma_portal_ack_email_confirm(uuid,text,uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.cleanma_portal_ack_invite_recipient(uuid),public.cleanma_portal_ack_invite_revoke(uuid) to authenticated;
grant execute on function public.cleanma_portal_ack_invite_reserve(uuid,uuid,text,text),
  public.cleanma_portal_ack_invite_invalidate(uuid) to service_role;
grant execute on function public.cleanma_portal_ack_email_visit(uuid,text),public.cleanma_portal_ack_email_confirm(uuid,text,uuid,text,boolean) to anon,authenticated;
