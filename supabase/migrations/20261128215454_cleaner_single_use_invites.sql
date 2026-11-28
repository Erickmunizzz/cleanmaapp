-- This table also holds the durable Owner notice until Zoho accepts it.
create table private.cleaner_email_invites (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null unique references public.staff(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  profile_id uuid not null references auth.users(id) on delete cascade,
  invited_by uuid not null,
  email text not null,
  token_hash text not null unique check (token_hash ~ '^[a-f0-9]{64}$'),
  issued_at timestamptz not null,
  expires_at timestamptz not null,
  delivered_at timestamptz,
  accepted_at timestamptz,
  accepted_name text,
  owner_sent_at timestamptz,
  owner_lease_id uuid,
  owner_lease_until timestamptz,
  owner_attempts int not null default 0,
  check (expires_at = issued_at + interval '24 hours')
);
alter table private.cleaner_email_invites enable row level security;
revoke all on private.cleaner_email_invites from public, anon, authenticated;
create index cleaner_email_invites_notice_pending on private.cleaner_email_invites(accepted_at)
  where accepted_at is not null and owner_sent_at is null;

-- Hosted GoTrue versions may apply admin app_metadata after the initial INSERT.
create trigger cleanma_link_invited_cleaner_metadata
  after update of raw_app_meta_data on auth.users
  for each row when (
    not coalesce(old.raw_app_meta_data ? 'cleanma_employee_id', false)
    and coalesce(new.raw_app_meta_data ? 'cleanma_employee_id', false)
  ) execute function private.link_invited_cleaner();

-- Leave ordinary and legacy password changes alone. Once the new invitation
-- flow is in use, only the separate acceptance transaction may activate it.
create or replace function private.complete_cleaner_password_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.raw_app_meta_data->>'cleanma_invite_required' = 'true'
    or exists (select 1 from private.cleaner_email_invites i
               where i.profile_id = new.id and i.accepted_at is null) then
    return new;
  end if;
  update public.profiles set must_change_password = false
    where id = new.id and role = 'cleaner' and must_change_password;
  return new;
end $$;

create function private.accept_cleaner_email_invite() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  invite private.cleaner_email_invites;
  employee public.staff;
  ticket uuid := (new.raw_app_meta_data->>'cleanma_accepted_invite')::uuid;
begin
  -- Keep lock order consistent with issue/reissue. The auth user update and
  -- acceptance/outbox changes commit together, even under concurrent POSTs.
  select s.* into employee from public.staff s
    where s.id = (new.raw_app_meta_data->>'cleanma_employee_id')::uuid
    and s.company_id = (new.raw_app_meta_data->>'cleanma_company_id')::uuid
    and s.profile_id = new.id and s.is_active
    for update;
  if not found then raise exception 'Invitation unavailable' using errcode = '42501'; end if;
  select * into invite from private.cleaner_email_invites i
    where i.id = ticket and i.staff_id = employee.id and i.company_id = employee.company_id
    and i.profile_id = new.id and i.accepted_at is null and i.expires_at > clock_timestamp()
    and i.email = lower(btrim(employee.email)) and i.email = lower(btrim(new.email))
    for update;
  if not found or new.email_confirmed_at is null or coalesce(new.encrypted_password, '') = '' then
    raise exception 'Invitation unavailable' using errcode = '42501';
  end if;
  update public.profiles set must_change_password = false
    where id = new.id and company_id = invite.company_id
    and role = 'cleaner' and is_active and must_change_password;
  if not found then raise exception 'Invitation unavailable' using errcode = '42501'; end if;
  update private.cleaner_email_invites
    set accepted_at = clock_timestamp(), accepted_name = employee.name where id = invite.id;
  return new;
end $$;
revoke all on function private.accept_cleaner_email_invite() from public, anon, authenticated;
create trigger cleanma_accept_cleaner_email_invite
  after update of raw_app_meta_data on auth.users
  for each row when (new.raw_app_meta_data->>'cleanma_invite_accept_attempt' is not null
    and (old.raw_app_meta_data->>'cleanma_invite_accept_attempt') is distinct from
        (new.raw_app_meta_data->>'cleanma_invite_accept_attempt'))
  execute function private.accept_cleaner_email_invite();

-- Invoker is the service role only. All inputs are scoped to verified tenant
-- records again in SQL. No tokens, notices or recipient emails are public.
create function public.cleanma_cleaner_invite_store(action text, payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  employee public.staff;
  invite private.cleaner_email_invites;
  moment timestamptz := clock_timestamp();
  recipient text;
  ticket uuid := (payload->>'invite_id')::uuid;
  lease uuid := (payload->>'lease_id')::uuid;
begin
  if action = 'issue' then
    select s.* into employee from public.staff s
      join public.profiles p on p.id = s.profile_id and p.company_id = s.company_id
      join auth.users u on u.id = p.id
      where s.id = (payload->>'staff_id')::uuid and s.company_id = (payload->>'company_id')::uuid
        and s.profile_id = (payload->>'profile_id')::uuid and s.is_active
        and p.role = 'cleaner' and p.is_active and p.must_change_password
        and lower(btrim(s.email)) = payload->>'email' and lower(btrim(u.email)) = payload->>'email'
        and u.raw_app_meta_data->>'cleanma_employee_id' = s.id::text
        and u.raw_app_meta_data->>'cleanma_company_id' = s.company_id::text
        and exists (select 1 from public.profiles o where o.id = (payload->>'owner_id')::uuid
                    and o.company_id = s.company_id and o.role = 'owner' and o.is_active)
      for update of s;
    if not found then return jsonb_build_object('status','unavailable'); end if;
    moment := clock_timestamp();
    select * into invite from private.cleaner_email_invites where staff_id = employee.id for update;
    if invite.accepted_at is not null then return jsonb_build_object('status','already_active'); end if;
    if invite.email = payload->>'email' and invite.expires_at > moment and invite.delivered_at is not null then
      return jsonb_build_object('status','already_sent');
    end if;
    if invite.issued_at > moment - interval '90 seconds' then
      return jsonb_build_object('status','sending');
    end if;
    insert into private.cleaner_email_invites(staff_id,company_id,profile_id,invited_by,email,token_hash,issued_at,expires_at)
      values(employee.id,employee.company_id,employee.profile_id,(payload->>'owner_id')::uuid,
        payload->>'email',payload->>'token_hash',moment,moment+interval '24 hours')
      on conflict(staff_id) do update set id = gen_random_uuid(), profile_id = excluded.profile_id,
        invited_by = excluded.invited_by, email = excluded.email, token_hash = excluded.token_hash,
        issued_at = excluded.issued_at, expires_at = excluded.expires_at, delivered_at = null
      returning * into invite;
    return jsonb_build_object('status','issued','id',invite.id);
  elsif action = 'delivered' then
    select s.* into employee from public.staff s join private.cleaner_email_invites i on i.staff_id = s.id
      where i.id = ticket for update of s;
    if not found then return null; end if;
    update private.cleaner_email_invites set delivered_at = coalesce(delivered_at,moment)
      where id = ticket returning * into invite;
    if found then
      update public.staff set invitation_sent_at = invite.delivered_at
        where id = invite.staff_id and company_id = invite.company_id and profile_id = invite.profile_id;
    end if;
    return null;
  elsif action = 'lookup' then
    select i.* into invite from private.cleaner_email_invites i
      join public.staff s on s.id = i.staff_id and s.company_id = i.company_id and s.profile_id = i.profile_id
      join public.profiles p on p.id = i.profile_id and p.company_id = i.company_id
      where i.token_hash = payload->>'token_hash' and i.accepted_at is null and i.expires_at > moment
        and s.is_active and lower(btrim(s.email)) = i.email
        and p.role = 'cleaner' and p.is_active and p.must_change_password;
    if not found then return null; end if;
    return jsonb_build_object('id',invite.id,'profile_id',invite.profile_id);
  elsif action = 'claim_notice' then
    select i.* into invite from private.cleaner_email_invites i
      join public.profiles o on o.id = i.invited_by and o.company_id = i.company_id
      join auth.users u on u.id = o.id
      where (ticket is null or i.id = ticket) and i.accepted_at is not null and i.owner_sent_at is null
        and i.owner_attempts < 5 and (i.owner_lease_until is null or i.owner_lease_until <= moment)
        and o.role = 'owner' and o.is_active and u.email_confirmed_at is not null and nullif(btrim(u.email),'') is not null
      order by i.accepted_at limit 1 for update of i skip locked;
    if not found then return null; end if;
    select u.email into recipient from auth.users u where u.id = invite.invited_by;
    update private.cleaner_email_invites set owner_attempts = owner_attempts + 1, owner_lease_id = lease,
      owner_lease_until = moment + interval '2 minutes' where id = invite.id;
    return jsonb_build_object('id',invite.id,'email',invite.email,'name',invite.accepted_name,'staff_id',invite.staff_id,'to',recipient);
  elsif action in ('sent_notice','retry_notice') then
    update private.cleaner_email_invites
      set owner_sent_at = case when action = 'sent_notice' then moment else null end,
          owner_lease_id = null,
          owner_lease_until = case when action = 'retry_notice' then moment + interval '30 minutes' else null end
      where id = ticket and owner_lease_id = lease and owner_sent_at is null;
    return null;
  end if;
  raise exception 'Invalid employee invitation operation' using errcode = '22023';
end $$;
revoke all on function public.cleanma_cleaner_invite_store(text,jsonb) from public, anon, authenticated;
grant execute on function public.cleanma_cleaner_invite_store(text,jsonb) to service_role;
