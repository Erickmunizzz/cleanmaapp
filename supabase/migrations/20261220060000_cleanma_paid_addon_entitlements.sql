-- Add-ons have separate Stripe subscriptions. No changes to base plan tables or policies.
create table private.cleanma_addon_claims (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id),
  owner_id uuid not null references auth.users(id),
  addon_key text not null check (addon_key in ('branded_client_portal', 'advanced_multibranch')),
  quantity integer not null check (quantity between 1 and 50),
  price_id text not null check (price_id ~ '^price_[A-Za-z0-9]+$'),
  customer_id text not null check (customer_id ~ '^cus_[A-Za-z0-9]+$'),
  state text not null default 'open' check (state in ('open','bound','cancelled')),
  created_at timestamptz not null default now(),
  check (addon_key <> 'branded_client_portal' or quantity = 1)
);
create unique index cleanma_addon_current_claim on private.cleanma_addon_claims(company_id, addon_key)
  where state in ('open','bound');

create table private.cleanma_addon_subscriptions (
  subscription_id text primary key check (subscription_id ~ '^sub_[A-Za-z0-9]+$'),
  claim_id uuid not null unique references private.cleanma_addon_claims(id),
  status text not null check (status in ('active','incomplete','past_due','cancelled')),
  period_end timestamptz,
  observed_at timestamptz not null,
  check (status <> 'active' or period_end is not null)
);

create table private.cleanma_addon_events (
  event_id text primary key check (event_id ~ '^evt_[A-Za-z0-9]+$'),
  processed_at timestamptz not null default now()
);

alter table private.cleanma_addon_claims enable row level security;
alter table private.cleanma_addon_subscriptions enable row level security;
alter table private.cleanma_addon_events enable row level security;
revoke all on private.cleanma_addon_claims, private.cleanma_addon_subscriptions,
  private.cleanma_addon_events from public, anon, authenticated;

-- Trusted caller must already have independently verified its tenant/access (for example a valid portal token).
create function private.company_addon_quantity_unchecked(target_company uuid, target_addon text)
returns integer language sql stable security definer set search_path = '' as $$
  select coalesce((
    select c.quantity
    from private.cleanma_addon_claims c
    join private.cleanma_addon_subscriptions a on a.claim_id = c.id
    join public.subscriptions s on s.company_id = c.company_id
    where c.company_id = target_company and c.addon_key = target_addon
      and c.state = 'bound' and a.status = 'active' and a.period_end > now()
      and s.status = 'active' and s.current_period_end > now()
  ), 0);
$$;
revoke all on function private.company_addon_quantity_unchecked(uuid,text) from public, anon, authenticated;

create function public.company_addon_quantity(target_company uuid, target_addon text)
returns integer language sql stable security definer set search_path = '' as $$
  select case when exists (
    select 1 from public.profiles p where p.id = auth.uid()
      and p.company_id = target_company and p.role = 'owner' and p.is_active
  ) then private.company_addon_quantity_unchecked(target_company,target_addon) else 0 end;
$$;
revoke all on function public.company_addon_quantity(uuid,text) from public, anon, authenticated;
grant execute on function public.company_addon_quantity(uuid,text) to authenticated;

create function public.company_has_addon(target_company uuid, target_addon text)
returns boolean language sql stable security invoker set search_path = '' as $$
  select public.company_addon_quantity(target_company,target_addon) > 0;
$$;
revoke all on function public.company_has_addon(uuid,text) from public, anon, authenticated;
grant execute on function public.company_has_addon(uuid,text) to authenticated;

-- Service role only. Quantity, price and payer are immutable for an individual claim.
create function public.claim_cleanma_addon_checkout(
  target_company uuid, target_owner uuid, target_addon text, requested_quantity integer,
  configured_price text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  base_customer text;
  c private.cleanma_addon_claims;
begin
  if target_addon is null or target_addon not in ('branded_client_portal','advanced_multibranch')
     or requested_quantity is null or requested_quantity not between 1 and 50
     or (target_addon = 'branded_client_portal' and requested_quantity <> 1)
     or configured_price is null or configured_price !~ '^price_[A-Za-z0-9]+$' then
     raise exception 'INVALID_ADDON_REQUEST';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(target_company::text,0));
  if not exists (select 1 from public.profiles p where p.id = target_owner
    and p.company_id = target_company and p.role = 'owner' and p.is_active) then
    raise exception 'OWNER_REQUIRED';
  end if;

  select b.customer_id into base_customer
    from private.cleanma_subscription_bindings b join public.subscriptions s using (company_id)
    where b.company_id = target_company and b.status = 'active' and s.status = 'active'
      and s.current_period_end > now();
  if base_customer is null then raise exception 'BASE_PLAN_REQUIRED'; end if;

  select * into c from private.cleanma_addon_claims
    where company_id = target_company and addon_key = target_addon and state in ('open','bound');
  if c.state = 'bound' then raise exception 'ADDON_SUBSCRIPTION_EXISTS'; end if;
  if c.id is not null then
    if c.owner_id is distinct from target_owner or c.customer_id is distinct from base_customer
        or c.quantity is distinct from requested_quantity or c.price_id is distinct from configured_price then
      raise exception 'ADDON_CHECKOUT_PENDING';
    end if;
    return to_jsonb(c);
  end if;
  insert into private.cleanma_addon_claims(company_id,owner_id,addon_key,quantity,price_id,customer_id)
    values (target_company,target_owner,target_addon,requested_quantity,configured_price,base_customer)
    returning * into c;
  return to_jsonb(c);
end;
$$;
revoke all on function public.claim_cleanma_addon_checkout(uuid,uuid,text,integer,text) from public, anon, authenticated;
grant execute on function public.claim_cleanma_addon_checkout(uuid,uuid,text,integer,text) to service_role;

-- Verified, freshly read Stripe snapshot. Replay/old state cannot extend access or affect the base plan.
create function public.apply_cleanma_addon_snapshot(
  event_id text, claim_id uuid, target_company uuid, target_addon text, customer_id text, price_id text,
  quantity integer, provider_subscription text, provider_status text, paid_period_end timestamptz,
  observed_at timestamptz
) returns void language plpgsql security definer set search_path = '' as $$
declare
  c private.cleanma_addon_claims;
  s private.cleanma_addon_subscriptions;
  inserted integer;
begin
  if event_id is null or event_id !~ '^evt_[A-Za-z0-9]+$'
    or provider_subscription is null or provider_subscription !~ '^sub_[A-Za-z0-9]+$'
    or provider_status is null or provider_status not in ('active','incomplete','past_due','cancelled')
    or observed_at is null or not pg_catalog.isfinite(observed_at)
    or observed_at > now() + interval '30 seconds'
    or (paid_period_end is not null and not pg_catalog.isfinite(paid_period_end))
    or (provider_status = 'active' and paid_period_end is null) then
    raise exception 'INVALID_ADDON_SNAPSHOT';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(target_company::text,0));
  select * into c from private.cleanma_addon_claims a where a.id = apply_cleanma_addon_snapshot.claim_id;
  if c.id is null or c.company_id is distinct from target_company or c.addon_key is distinct from target_addon
    or c.customer_id is distinct from apply_cleanma_addon_snapshot.customer_id
    or c.price_id is distinct from apply_cleanma_addon_snapshot.price_id
    or c.quantity is distinct from apply_cleanma_addon_snapshot.quantity then
    raise exception 'UNKNOWN_ADDON_CHECKOUT';
  end if;
  insert into private.cleanma_addon_events(event_id) values(event_id) on conflict do nothing;
  get diagnostics inserted = row_count;
  if inserted = 0 then return; end if;

  select * into s from private.cleanma_addon_subscriptions a where a.claim_id = c.id;
  if s.subscription_id is not null and s.subscription_id <> provider_subscription then
    raise exception 'ADDON_SUBSCRIPTION_CONFLICT';
  end if;
  if c.state = 'cancelled' or s.observed_at >= apply_cleanma_addon_snapshot.observed_at then return; end if;

  insert into private.cleanma_addon_subscriptions(subscription_id,claim_id,status,period_end,observed_at)
    values (provider_subscription,c.id,provider_status,paid_period_end,apply_cleanma_addon_snapshot.observed_at)
    on conflict(subscription_id) do update set
      status = excluded.status, period_end = excluded.period_end, observed_at = excluded.observed_at
      where cleanma_addon_subscriptions.claim_id = excluded.claim_id;
  if not found then raise exception 'ADDON_SUBSCRIPTION_CONFLICT'; end if;

  update private.cleanma_addon_claims
    set state = case when provider_status = 'cancelled' then 'cancelled' else 'bound' end
    where id = c.id;
end;
$$;
revoke all on function public.apply_cleanma_addon_snapshot(text,uuid,uuid,text,text,text,integer,text,text,timestamptz,timestamptz) from public, anon, authenticated;
grant execute on function public.apply_cleanma_addon_snapshot(text,uuid,uuid,text,text,text,integer,text,text,timestamptz,timestamptz) to service_role;

-- Reopening is safe only for a provider-confirmed expired Checkout with no subscription.
create function public.close_expired_cleanma_addon_checkout(
  event_id text, claim_id uuid, target_company uuid, target_addon text, customer_id text
) returns void language plpgsql security definer set search_path = '' as $$
declare c private.cleanma_addon_claims;
begin
  if event_id is null or event_id !~ '^evt_[A-Za-z0-9]+$' then raise exception 'INVALID_ADDON_SNAPSHOT'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(target_company::text,0));
  select * into c from private.cleanma_addon_claims a where a.id = close_expired_cleanma_addon_checkout.claim_id;
  if c.id is null or c.company_id is distinct from target_company or c.addon_key is distinct from target_addon
    or c.customer_id is distinct from close_expired_cleanma_addon_checkout.customer_id then
    raise exception 'UNKNOWN_ADDON_CHECKOUT';
  end if;
  insert into private.cleanma_addon_events(event_id) values(event_id) on conflict do nothing;
  update private.cleanma_addon_claims set state = 'cancelled' where id = c.id and state = 'open';
end;
$$;
revoke all on function public.close_expired_cleanma_addon_checkout(text,uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.close_expired_cleanma_addon_checkout(text,uuid,uuid,text,text) to service_role;

create function public.get_cleanma_addon_status(target_company uuid, target_owner uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles p where p.id = target_owner
    and p.company_id = target_company and p.role = 'owner' and p.is_active) then
    raise exception 'OWNER_REQUIRED';
  end if;
  return coalesce((select jsonb_object_agg(c.addon_key, jsonb_build_object(
    'quantity', private.company_addon_quantity_unchecked(target_company,c.addon_key),
    'state', case
      when private.company_addon_quantity_unchecked(target_company,c.addon_key) > 0 then 'active'
      when c.state = 'open' then 'pending'
      when a.status = 'past_due' then 'past_due'
      else 'pending'
    end))
    from private.cleanma_addon_claims c
    left join private.cleanma_addon_subscriptions a on a.claim_id = c.id
    where c.company_id = target_company and c.state in ('open','bound')), '{}'::jsonb);
end;
$$;
revoke all on function public.get_cleanma_addon_status(uuid,uuid) from public,anon,authenticated;
grant execute on function public.get_cleanma_addon_status(uuid,uuid) to service_role;
