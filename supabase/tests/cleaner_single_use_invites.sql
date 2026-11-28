-- Synthetic lifecycle test. Run only in an isolated database after migrations.
begin;
set local timezone = 'Europe/London';
do $$
declare
  owner_id uuid := gen_random_uuid();
  target uuid;
  cleaner_id uuid := gen_random_uuid();
  employee_id uuid;
  email text := cleaner_id || '@example.invalid';
  old_hash text := repeat('a',64);
  next_hash text := repeat('b',64);
  next_ticket uuid;
  binding jsonb;
  lookup jsonb;
  notice jsonb;
  lease uuid := gen_random_uuid();
  metadata jsonb;
begin
  insert into auth.users(id,email,raw_app_meta_data,raw_user_meta_data,email_confirmed_at)
    values(owner_id,owner_id||'@example.invalid','{"provider":"email"}','{"cleanma_owner_signup":{"version":1,"plan":"starter","interval":"month"}}',clock_timestamp());
  select company_id into strict target from public.profiles where id=owner_id and role='owner';
  insert into public.staff(company_id,name,email) values(target,'Synthetic cleaner',email) returning id into employee_id;
  metadata := jsonb_build_object('provider','email','cleanma_employee_id',employee_id,'cleanma_company_id',target,
    'cleanma_invite_required',true);
  -- Match GoTrue’s admin create order: insert, then apply app_metadata.
  insert into auth.users(id,email,raw_app_meta_data,encrypted_password)
    values(cleaner_id,email,'{"provider":"email"}','placeholder-unknown');
  update auth.users set raw_app_meta_data=metadata where id=cleaner_id;
  if not exists(select 1 from public.staff where id=employee_id and profile_id=cleaner_id)
    then raise exception 'Provisioning did not link the Cleaner'; end if;
  update auth.users set encrypted_password='different-placeholder' where id=cleaner_id;
  if not exists(select 1 from public.profiles where id=cleaner_id and must_change_password)
    then raise exception 'Changing a pending password bypassed the invitation'; end if;
  binding := jsonb_build_object('staff_id',employee_id,'profile_id',cleaner_id,
    'company_id',target,'owner_id',owner_id,'email',email);
  lookup := public.cleanma_cleaner_invite_store('issue',binding||jsonb_build_object('token_hash',old_hash));
  if lookup->>'status' <> 'issued' then raise exception 'Invitation not issued'; end if;
  perform public.cleanma_cleaner_invite_store('delivered',jsonb_build_object('invite_id',lookup->>'id'));
  if (public.cleanma_cleaner_invite_store('issue',binding||jsonb_build_object('token_hash',next_hash))->>'status') <> 'already_sent'
    then raise exception 'Live link was replaced'; end if;
  if not exists(select 1 from private.cleaner_email_invites where id=(lookup->>'id')::uuid
    and expires_at-issued_at=interval '24 hours') then raise exception 'Incorrect expiry'; end if;
  update private.cleaner_email_invites set issued_at=issued_at-interval '25 hours',expires_at=expires_at-interval '25 hours'
    where id=(lookup->>'id')::uuid;
  if public.cleanma_cleaner_invite_store('lookup',jsonb_build_object('token_hash',old_hash)) is not null
    then raise exception 'An expired link is usable'; end if;
  lookup := public.cleanma_cleaner_invite_store('issue',binding||jsonb_build_object('token_hash',next_hash));
  next_ticket := (lookup->>'id')::uuid;
  if next_ticket is null then raise exception 'Expired invite could not be renewed'; end if;
  if public.cleanma_cleaner_invite_store('lookup',jsonb_build_object('token_hash',old_hash)) is not null
    then raise exception 'Renewal revived the old link'; end if;
  if public.cleanma_cleaner_invite_store('claim_notice',jsonb_build_object('invite_id',next_ticket,'lease_id',lease)) is not null
    then raise exception 'Owner email queued before acceptance'; end if;

  update auth.users set email_confirmed_at=clock_timestamp() where id=cleaner_id;
  update auth.users set encrypted_password='chosen-password-hash' where id=cleaner_id;
  update auth.users set raw_app_meta_data=metadata||jsonb_build_object('cleanma_accepted_invite',next_ticket,
    'cleanma_invite_accept_attempt',gen_random_uuid()) where id=cleaner_id;
  if not exists(select 1 from public.profiles where id=cleaner_id and role='cleaner' and not must_change_password)
    then raise exception 'Accepting the link did not activate the Cleaner'; end if;
  if public.cleanma_cleaner_invite_store('lookup',jsonb_build_object('token_hash',next_hash)) is not null
    then raise exception 'Link was reusable'; end if;
  begin
    update auth.users set encrypted_password='replay-password-hash' where id=cleaner_id;
    update auth.users set raw_app_meta_data=metadata||jsonb_build_object('cleanma_accepted_invite',next_ticket,
      'cleanma_invite_accept_attempt',gen_random_uuid()) where id=cleaner_id;
    raise exception 'Concurrent request which already looked up the link succeeded';
  exception when insufficient_privilege then null;
  end;
  if not exists(select 1 from auth.users where id=cleaner_id and encrypted_password='chosen-password-hash')
    then raise exception 'Replay overwrote the chosen password'; end if;

  notice := public.cleanma_cleaner_invite_store('claim_notice',jsonb_build_object('invite_id',next_ticket,'lease_id',lease));
  if notice->>'to' is distinct from owner_id||'@example.invalid' or notice->>'email' is distinct from email
    or notice->>'name' is distinct from 'Synthetic cleaner' then raise exception 'Notice recipient or content mismatch'; end if;
  if public.cleanma_cleaner_invite_store('claim_notice',jsonb_build_object('invite_id',next_ticket,'lease_id',gen_random_uuid())) is not null
    then raise exception 'Two workers leased the same notice'; end if;
  perform public.cleanma_cleaner_invite_store('sent_notice',jsonb_build_object('invite_id',next_ticket,'lease_id',lease));
  if public.cleanma_cleaner_invite_store('claim_notice',jsonb_build_object('invite_id',next_ticket,'lease_id',gen_random_uuid())) is not null
    then raise exception 'Sent notice was queued again'; end if;
  if has_function_privilege('authenticated','public.cleanma_cleaner_invite_store(text,jsonb)','EXECUTE')
    or has_function_privilege('anon','public.cleanma_cleaner_invite_store(text,jsonb)','EXECUTE')
    then raise exception 'Invite RPC accessible to a browser role'; end if;
end $$;
rollback;
