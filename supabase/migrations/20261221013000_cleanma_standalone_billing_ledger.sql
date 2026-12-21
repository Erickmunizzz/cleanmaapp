-- Isolated standalone billing ledger. No write to public.subscriptions or Connect.
create table private.cleanma_standalone_orders (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id),
  owner_id uuid not null references auth.users(id),
  product text not null check (product in ('branded_client_portal','advanced_multibranch')),
  quantity integer not null check (quantity between 1 and 50),
  price_id text not null check (price_id ~ '^price_[A-Za-z0-9]+$'),
  mode text not null check (mode in ('test','live')),
  status text not null default 'pending' check (status in ('pending','active','past_due','closed')),
  checkout_session text unique check (checkout_session ~ '^cs_(test|live)_[A-Za-z0-9]+$'),
  stripe_customer text check (stripe_customer ~ '^cus_[A-Za-z0-9]+$'),
  stripe_subscription text unique check (stripe_subscription ~ '^sub_[A-Za-z0-9]+$'),
  paid_through timestamptz,
  observed_at timestamptz,
  created_at timestamptz not null default now(),
  check (product <> 'branded_client_portal' or quantity = 1),
  check (status <> 'active' or (paid_through is not null and stripe_subscription is not null)),
  check (checkout_session is null or starts_with(checkout_session,'cs_'||mode||'_'))
);
create unique index cleanma_standalone_one_open_per_product
on private.cleanma_standalone_orders(company_id,product,mode) where status<>'closed';
alter table private.cleanma_standalone_orders enable row level security;
revoke all on table private.cleanma_standalone_orders from public,anon,authenticated;

-- Only a trusted server establishes the mode and fulfills paid orders.
-- Test orders cannot grant access through the production helper.
create function private.cleanma_standalone_product_quantity(company uuid, sku text)
returns integer language sql stable security definer set search_path=''
as $$
  select coalesce((select o.quantity from private.cleanma_standalone_orders o
    where o.company_id=company and o.product=sku and o.status='active'
    and o.mode='live' and o.paid_through>now()),0);
$$;
revoke all on function private.cleanma_standalone_product_quantity(uuid,text) from public,anon,authenticated;

create function public.cleanma_standalone_create_order(company uuid, owner uuid, sku text, qty integer, price text, stripe_mode text)
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
  if not exists (
    select 1 from public.profiles p join auth.users u on u.id=p.id
    where p.id=owner and p.company_id=company and p.role='owner' and p.is_active
      and u.email_confirmed_at is not null and not u.is_anonymous
      and (u.banned_until is null or u.banned_until<=now())
  ) then raise exception 'Verified owner required.' using errcode='42501'; end if;
  insert into private.cleanma_standalone_orders(company_id,owner_id,product,quantity,price_id,mode)
    values(company,owner,sku,qty,price,stripe_mode) returning id into result;
  return result;
end;
$$;

create function public.cleanma_standalone_bind_checkout(order_id uuid, stripe_mode text, session_id text)
returns boolean language sql security definer set search_path='' as $$
  with changed as (
    update private.cleanma_standalone_orders o set checkout_session=session_id
    where o.id=order_id and o.mode=stripe_mode and o.status='pending'
      and session_id is not null and (o.checkout_session is null or o.checkout_session=session_id)
    returning 1
  ) select exists(select 1 from changed);
$$;

-- Called only after the dedicated webhook has refetched Checkout, Subscription
-- and latest paid invoice from the expected Stripe account. Data is not from
-- the browser or event metadata alone. Terminal cancellation cannot revive.
create function public.cleanma_standalone_record_snapshot(
  order_id uuid, stripe_mode text, session_id text, payer text, subscription text,
  sku text, qty integer, price text, new_status text, coverage_end timestamptz, snapshot_at timestamptz
) returns boolean language sql security definer set search_path='' as $$
  with changed as (
    update private.cleanma_standalone_orders o
      set stripe_customer=payer, stripe_subscription=subscription, status=new_status,
          paid_through=coverage_end, observed_at=snapshot_at
    where o.id=order_id and o.mode=stripe_mode and o.checkout_session=session_id
      and o.product=sku and o.price_id=price and o.quantity=qty
      and payer is not null and subscription is not null
      and new_status in ('active','past_due','closed')
      and (o.stripe_customer is null or o.stripe_customer=payer)
      and (o.stripe_subscription is null or o.stripe_subscription=subscription)
      and o.status<>'closed' and snapshot_at is not null
      and (o.observed_at is null or o.observed_at < snapshot_at)
      and (new_status<>'active' or coverage_end>now())
    returning 1
  ) select exists(select 1 from changed);
$$;

create function public.cleanma_standalone_expire_order(order_id uuid, stripe_mode text, session_id text)
returns boolean language sql security definer set search_path='' as $$
  with changed as (
    update private.cleanma_standalone_orders o set status='closed'
    where o.id=order_id and o.mode=stripe_mode and o.checkout_session=session_id
      and o.status='pending' and o.stripe_subscription is null
    returning 1
  ) select exists(select 1 from changed);
$$;
revoke all on function public.cleanma_standalone_create_order(uuid,uuid,text,integer,text,text),
  public.cleanma_standalone_bind_checkout(uuid,text,text),
  public.cleanma_standalone_record_snapshot(uuid,text,text,text,text,text,integer,text,text,timestamptz,timestamptz),
  public.cleanma_standalone_expire_order(uuid,text,text) from public,anon,authenticated;
grant execute on function public.cleanma_standalone_create_order(uuid,uuid,text,integer,text,text),
  public.cleanma_standalone_bind_checkout(uuid,text,text),
  public.cleanma_standalone_record_snapshot(uuid,text,text,text,text,text,integer,text,text,timestamptz,timestamptz),
  public.cleanma_standalone_expire_order(uuid,text,text) to service_role;
