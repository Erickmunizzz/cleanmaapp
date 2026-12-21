-- Independent, no-card trials. A trial never creates a Stripe object.
create table private.cleanma_standalone_trial_config (
  product text primary key check (product in ('branded_client_portal','advanced_multibranch')),
  enabled boolean not null default false,
  billing_mode text not null default 'live' check (billing_mode in ('live','test'))
);
insert into private.cleanma_standalone_trial_config(product)
values ('branded_client_portal'),('advanced_multibranch');
create table private.cleanma_standalone_trials (
  company_id uuid not null references public.companies(id),
  product text not null references private.cleanma_standalone_trial_config(product),
  started_by uuid references auth.users(id) on delete set null,
  started_at timestamptz not null default now(),
  ends_at timestamptz not null default (now()+interval '336 hours'),
  primary key(company_id,product),
  check(ends_at-started_at=interval '336 hours')
);
alter table private.cleanma_standalone_trials enable row level security;
alter table private.cleanma_standalone_trial_config enable row level security;
revoke all on private.cleanma_standalone_trials,private.cleanma_standalone_trial_config from public,anon,authenticated;

create function private.cleanma_standalone_paid_quantity(target_company uuid,sku text)
returns integer language sql stable security definer set search_path='' as $$
  select coalesce((select o.quantity from private.cleanma_standalone_orders o
    join private.cleanma_standalone_trial_config cfg on cfg.product=o.product and cfg.billing_mode=o.mode
    where o.company_id=target_company and o.product=sku and o.status='active'
      and o.paid_through>now()),0);
$$;
revoke all on function private.cleanma_standalone_paid_quantity(uuid,text) from public,anon,authenticated;

create or replace function private.cleanma_standalone_product_quantity(company uuid,sku text)
returns integer language sql stable security definer set search_path='' as $$
  select greatest(private.cleanma_standalone_paid_quantity(company,sku),case when exists (
    select 1 from private.cleanma_standalone_trials t join private.cleanma_standalone_trial_config cfg using (product)
    where t.company_id=company and t.product=sku and cfg.enabled and t.ends_at>now()
  ) then 1 else 0 end);
$$;

create function public.cleanma_standalone_start_trial(sku text)
returns timestamptz language plpgsql security definer set search_path='' as $$
declare
  company uuid := private.cleanma_standalone_verified_owner();
  expires timestamptz;
begin
  if company is null then raise exception 'Verified owner required.' using errcode='42501'; end if;
  if not exists (select 1 from private.cleanma_standalone_trial_config cfg where cfg.product=sku and cfg.enabled)
    then raise exception 'Trial unavailable.' using errcode='22023';
  end if;
  if exists (select 1 from private.cleanma_standalone_orders o where o.company_id=company and o.product=sku
      and o.mode=(select cfg.billing_mode from private.cleanma_standalone_trial_config cfg where cfg.product=sku) and o.stripe_subscription is not null)
    then raise exception 'This product has already been subscribed to.' using errcode='22023';
  end if;
  insert into private.cleanma_standalone_trials(company_id,product,started_by)
    values(company,sku,auth.uid()) on conflict(company_id,product) do nothing;
  select t.ends_at into expires from private.cleanma_standalone_trials t where t.company_id=company and t.product=sku;
  return expires;
end;
$$;
revoke all on function public.cleanma_standalone_start_trial(text) from public,anon,authenticated;
grant execute on function public.cleanma_standalone_start_trial(text) to authenticated;

create or replace function public.current_cleanma_standalone_products()
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'companyId', company,
    'brandedClientPortal', private.cleanma_standalone_product_quantity(company,'branded_client_portal')>0,
    'additionalBranches', private.cleanma_standalone_product_quantity(company,'advanced_multibranch'),
    'products', (select jsonb_object_agg(cfg.product,jsonb_build_object(
      'state', case
        when private.cleanma_standalone_paid_quantity(company,cfg.product)>0 then 'paid'
        when not cfg.enabled then 'unavailable'
        when t.ends_at>now() then 'trial'
        when t.ends_at<=now() then 'expired'
        when exists (select 1 from private.cleanma_standalone_orders o where o.company_id=company
          and o.product=cfg.product and o.mode=cfg.billing_mode and o.stripe_subscription is not null) then 'expired'
        else 'eligible' end,
      'trialEnd', t.ends_at
    )) from private.cleanma_standalone_trial_config cfg left join private.cleanma_standalone_trials t
      on t.product=cfg.product and t.company_id=company)
  )
  from (select private.cleanma_standalone_verified_owner() as company) v where company is not null;
$$;
