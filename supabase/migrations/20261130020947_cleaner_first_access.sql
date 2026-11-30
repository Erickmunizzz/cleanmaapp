create table public.cleaner_activations (
  staff_id uuid primary key references public.staff(id) on delete cascade,
  company_id uuid not null,
  profile_id uuid not null unique references public.profiles(id) on delete cascade,
  email text not null,
  seed uuid not null,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default clock_timestamp(),
  send_attempt_at timestamptz not null default clock_timestamp(),
  claim uuid,
  claimed_at timestamptz,
  activated_at timestamptz,
  activation_transaction xid8,
  revoked_at timestamptz
);
alter table public.cleaner_activations enable row level security;
revoke all on public.cleaner_activations from public, anon, authenticated;
grant select, insert, update on public.cleaner_activations to service_role;

create function public.cleaner_activation_issue(
  p_staff uuid, p_company uuid, p_profile uuid, p_email text, p_seed uuid, p_hash text, p_resend boolean
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare current_invite public.cleaner_activations;
begin
  if not exists (select 1 from public.staff s join public.profiles p on p.id=s.profile_id
       where s.id=p_staff and s.company_id=p_company and s.profile_id=p_profile
       and lower(btrim(s.email))=p_email and s.is_active and p.is_active
       and p.company_id=p_company and p.role='cleaner' and p.must_change_password)
  then return jsonb_build_object('status','ineligible'); end if;
  insert into public.cleaner_activations (staff_id,company_id,profile_id,email,seed,token_hash)
    values (p_staff,p_company,p_profile,p_email,p_seed,p_hash) on conflict (staff_id) do nothing;
  select * into current_invite from public.cleaner_activations where staff_id=p_staff for update;
  if (current_invite.company_id,current_invite.profile_id,current_invite.email) is distinct from
      (p_company,p_profile,p_email) or current_invite.activated_at is not null
  then return jsonb_build_object('status','ineligible'); end if;
  if current_invite.seed<>p_seed then
    if current_invite.revoked_at is not null then
      update public.cleaner_activations set seed=p_seed, token_hash=p_hash, created_at=clock_timestamp(),
        send_attempt_at=clock_timestamp(), revoked_at=null, claim=null, claimed_at=null,
        activation_transaction=null where staff_id=p_staff returning * into current_invite;
    else
      if not p_resend and exists(select 1 from public.staff where id=p_staff and invitation_sent_at is not null)
      then return jsonb_build_object('status','already_sent'); end if;
      if current_invite.send_attempt_at > clock_timestamp()-interval '45 seconds'
      then return jsonb_build_object('status','busy'); end if;
      update public.cleaner_activations set send_attempt_at=clock_timestamp()
        where staff_id=p_staff returning * into current_invite;
    end if;
  end if;
  return jsonb_build_object('status','ready','seed',current_invite.seed,'hash',current_invite.token_hash);
end $$;

create function public.cleaner_activation_revoke(p_staff uuid,p_company uuid)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  update public.cleaner_activations set revoked_at=clock_timestamp(), claim=null, claimed_at=null
    where staff_id=p_staff and company_id=p_company and activated_at is null and revoked_at is null;
  if not found then return false; end if;
  update public.staff set invitation_sent_at=null where id=p_staff and company_id=p_company;
  return true;
end $$;

create function public.cleaner_activation_record(p_staff uuid,p_hash text)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  perform 1 from public.cleaner_activations where staff_id=p_staff and token_hash=p_hash and revoked_at is null for update;
  if found then update public.staff set invitation_sent_at=clock_timestamp() where id=p_staff; end if;
end $$;

create function public.cleaner_activation_claim(p_hash text,p_claim uuid)
returns uuid language sql security invoker set search_path = '' as $$
  update public.cleaner_activations i set claim=p_claim, claimed_at=clock_timestamp()
    where i.token_hash=p_hash and i.activated_at is null and i.revoked_at is null
    -- This only leases the POST reservation; the invitation never expires.
    and (i.claim is null or i.claimed_at < clock_timestamp()-interval '90 seconds')
    and exists(select 1 from public.staff s join public.profiles p on p.id=s.profile_id
      where s.id=i.staff_id and s.company_id=i.company_id and s.profile_id=i.profile_id
      and lower(btrim(s.email))=i.email and s.is_active and p.is_active
      and p.company_id=i.company_id and p.role='cleaner' and p.must_change_password)
    returning i.profile_id;
$$;

create function public.cleaner_activation_release(p_hash text,p_claim uuid)
returns void language sql security invoker set search_path = '' as $$
  update public.cleaner_activations set claim=null, claimed_at=null
    where token_hash=p_hash and claim=p_claim and activated_at is null and revoked_at is null;
$$;

revoke execute on function public.cleaner_activation_issue(uuid,uuid,uuid,text,uuid,text,boolean),
  public.cleaner_activation_revoke(uuid,uuid), public.cleaner_activation_record(uuid,text), public.cleaner_activation_claim(text,uuid),
  public.cleaner_activation_release(text,uuid) from public, anon, authenticated;
grant execute on function public.cleaner_activation_issue(uuid,uuid,uuid,text,uuid,text,boolean),
  public.cleaner_activation_revoke(uuid,uuid), public.cleaner_activation_record(uuid,text), public.cleaner_activation_claim(text,uuid),
  public.cleaner_activation_release(text,uuid) to service_role;

-- GoTrue updates the password before app_metadata in the same transaction.
-- The existing Auth password trigger flips the Cleaner profile flag, so we
-- can record the first password's transaction without storing passwords.
create function private.consume_cleaner_first_access() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.cleaner_activations set activated_at=clock_timestamp(), activation_transaction=pg_current_xact_id()
    where profile_id=new.id and activated_at is null and revoked_at is null;
  return new;
end $$;
revoke execute on function private.consume_cleaner_first_access() from public, anon, authenticated;
create trigger cleanma_consume_cleaner_first_access after update of must_change_password on public.profiles
  for each row when (old.must_change_password and not new.must_change_password and new.role='cleaner')
  execute function private.consume_cleaner_first_access();

-- The server supplies an admin-only, non-secret claim marker. A stale or
-- revoked claim makes the GoTrue transaction roll back its password change.
create function private.guard_cleaner_first_access() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.cleaner_activations i
    join public.staff s on s.id=i.staff_id and s.profile_id=i.profile_id and s.company_id=i.company_id
    join public.profiles p on p.id=i.profile_id and p.company_id=i.company_id
    where i.profile_id=new.id and i.claim::text=new.raw_app_meta_data->>'cleanma_first_access_claim'
    and i.revoked_at is null and i.activated_at is not null and i.activation_transaction=pg_current_xact_id()
    and p.is_active and p.role='cleaner' and s.is_active and lower(btrim(s.email))=i.email
    and lower(btrim(new.email))=i.email
    and new.raw_app_meta_data->>'cleanma_employee_id'=i.staff_id::text
    and new.raw_app_meta_data->>'cleanma_company_id'=i.company_id::text
    for share of s
  ) then raise exception 'Cleaner first-access authorization changed' using errcode='42501'; end if;
  return new;
end $$;
revoke execute on function private.guard_cleaner_first_access() from public, anon, authenticated;
create trigger cleanma_guard_cleaner_first_access after update of raw_app_meta_data on auth.users
  for each row when (new.raw_app_meta_data->>'cleanma_first_access_claim' is not null
    and (old.raw_app_meta_data->>'cleanma_first_access_claim') is distinct from (new.raw_app_meta_data->>'cleanma_first_access_claim'))
  execute function private.guard_cleaner_first_access();
