-- Keep the existing active/paid access checks, Starter/Growth provisioning and
-- direct legacy RPC contract intact. Enforce email/password only on a first
-- standalone trial and surface its atomic creation to the welcome sender.
create function private.cleanma_create_verified_standalone_trial(sku text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  company uuid := private.cleanma_standalone_verified_owner();
  actor uuid := auth.uid();
  expires timestamptz;
  created boolean := false;
begin
  if company is null then raise exception 'Verified owner required.' using errcode = '42501'; end if;
  if not exists (select 1 from private.cleanma_standalone_trial_config cfg where cfg.product = sku and cfg.enabled)
    then raise exception 'Trial unavailable.' using errcode = '22023';
  end if;
  if exists (select 1 from private.cleanma_standalone_orders o where o.company_id = company and o.product = sku
      and o.mode = (select cfg.billing_mode from private.cleanma_standalone_trial_config cfg where cfg.product = sku)
      and o.stripe_subscription is not null)
    then raise exception 'This product has already been subscribed to.' using errcode = '22023';
  end if;

  select t.ends_at into expires from private.cleanma_standalone_trials t
    where t.company_id = company and t.product = sku;
  if expires is not null then
    return jsonb_build_object('endsAt', expires, 'created', false);
  end if;

  if not exists (
    select 1 from auth.users u where u.id = actor and u.email_confirmed_at is not null
      and nullif(btrim(u.email), '') is not null and nullif(btrim(u.encrypted_password), '') is not null
  ) then raise exception 'A verified email and password are required to start this trial.' using errcode = '42501'; end if;

  insert into private.cleanma_standalone_trials(company_id, product, started_by)
    values(company, sku, actor) on conflict (company_id, product) do nothing
    returning ends_at into expires;
  if found then
    created := true;
  else
    select t.ends_at into expires from private.cleanma_standalone_trials t
      where t.company_id = company and t.product = sku;
  end if;

  return jsonb_build_object('endsAt', expires, 'created', created);
end;
$$;
revoke all on function private.cleanma_create_verified_standalone_trial(text) from public, anon, authenticated;

create function public.cleanma_standalone_activate_trial(sku text)
returns jsonb language sql security definer set search_path = '' as $$
  select private.cleanma_create_verified_standalone_trial(sku);
$$;
revoke all on function public.cleanma_standalone_activate_trial(text) from public, anon, authenticated;
grant execute on function public.cleanma_standalone_activate_trial(text) to authenticated;

-- An older app tab may still call the original function. Keep its timestamp
-- response and trial activation, but apply the same verified-password rule.
-- The old path never calls SMTP.
create or replace function public.cleanma_standalone_start_trial(sku text)
returns timestamptz language sql security definer set search_path = '' as $$
  select (private.cleanma_create_verified_standalone_trial(sku)->>'endsAt')::timestamptz;
$$;
