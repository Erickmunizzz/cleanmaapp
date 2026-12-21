-- Depends on 20261221013000: private.cleanma_standalone_product_quantity(uuid,text).
-- This migration does not modify Owner/Cleaner roles, the base subscription,
-- the general app gate, workspace signup, or the existing free Growth trial.
create or replace function private.company_addon_quantity_unchecked(target_company uuid, target_addon text)
returns integer language sql stable security definer set search_path = '' as $$
  select greatest(coalesce((
    select c.quantity
    from private.cleanma_addon_claims c
    join private.cleanma_addon_subscriptions a on a.claim_id=c.id
    join public.subscriptions s on s.company_id=c.company_id
    where c.company_id=target_company and c.addon_key=target_addon
      and c.state='bound' and a.status='active' and a.period_end>now()
      and s.status='active' and s.current_period_end>now()
  ),0), case
    when target_addon='advanced_multibranch'
      and private.cleanma_standalone_product_quantity(target_company,target_addon)>0
    then 1+private.cleanma_standalone_product_quantity(target_company,target_addon)
    else coalesce(private.cleanma_standalone_product_quantity(target_company,target_addon),0)
  end);
$$;

-- Existing customers can use the older paid-base entitlements normally.
-- The standalone area uses the independent ledger only, never trial/base status.
create function private.cleanma_standalone_verified_owner()
returns uuid language sql stable security definer set search_path = '' as $$
  select p.company_id
    from public.profiles p join auth.users u on u.id=p.id
    where p.id=auth.uid() and p.role='owner' and p.is_active
      and u.email_confirmed_at is not null and not u.is_anonymous
      and (u.banned_until is null or u.banned_until<=now());
$$;
revoke all on function private.cleanma_standalone_verified_owner() from public,anon,authenticated;

create function public.current_cleanma_standalone_products()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'companyId', owner_company,
    'brandedClientPortal', private.cleanma_standalone_product_quantity(owner_company,'branded_client_portal')>0,
    'additionalBranches', private.cleanma_standalone_product_quantity(owner_company,'advanced_multibranch')
  )
  from (select private.cleanma_standalone_verified_owner() as owner_company) v
  where owner_company is not null;
$$;
revoke all on function public.current_cleanma_standalone_products() from public,anon,authenticated;
grant execute on function public.current_cleanma_standalone_products() to authenticated;

create function private.cleanma_require_standalone_product(product text)
returns uuid language plpgsql stable security definer set search_path = '' as $$
declare company uuid := private.cleanma_standalone_verified_owner();
begin
  if product is null or product not in ('branded_client_portal','advanced_multibranch')
    or company is null
    or coalesce(private.cleanma_standalone_product_quantity(company,product),0)<1 then
    raise exception 'Active product and owner access required.' using errcode='42501';
  end if;
  return company;
end;
$$;
revoke all on function private.cleanma_require_standalone_product(text) from public,anon,authenticated;

-- Setup only: the standalone branch owner may create customer/team directory
-- entries without touching financial details, auth accounts or invite flows.
create function public.cleanma_standalone_register_record(product text, record_kind text, display_name text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare company uuid := private.cleanma_require_standalone_product(product); result uuid;
begin
  if display_name is null or char_length(btrim(display_name)) not between 1 and 120 then
    raise exception 'Enter a name between 1 and 120 characters.' using errcode='22023';
  end if;
  if record_kind='customer' then
    insert into public.clients(company_id,name) values (company,btrim(display_name)) returning id into result;
  elsif record_kind='staff' and product='advanced_multibranch' then
    insert into public.staff(company_id,name) values (company,btrim(display_name)) returning id into result;
  else
    raise exception 'This record is not available in the selected product.' using errcode='42501';
  end if;
  return result;
end;
$$;
revoke all on function public.cleanma_standalone_register_record(text,text,text) from public,anon,authenticated;
grant execute on function public.cleanma_standalone_register_record(text,text,text) to authenticated;
