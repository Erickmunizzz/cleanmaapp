-- Separate checkout claims. Service-only, no modification to base or Connect.
create function public.cleanma_standalone_reserve_checkout(
 target_company uuid, actor uuid, sku text, qty integer, configured_price text, stripe_mode text
) returns jsonb language plpgsql security definer set search_path='' as $$
declare existing private.cleanma_standalone_orders; result uuid;
begin
 if not exists (select 1 from public.profiles p join auth.users u on u.id=p.id
   where p.id=actor and p.company_id=target_company and p.role='owner' and p.is_active
   and u.email_confirmed_at is not null and not u.is_anonymous
   and (u.banned_until is null or u.banned_until<=now())) then
  raise exception 'Verified owner required.' using errcode='42501';
 end if;
 if not exists (select 1 from private.cleanma_standalone_trial_config c where c.product=sku and c.enabled and c.billing_mode=stripe_mode)
  or not (exists (select 1 from private.cleanma_standalone_trials t where t.company_id=target_company and t.product=sku and t.ends_at<=now())
   or exists (select 1 from private.cleanma_standalone_orders o where o.company_id=target_company
      and o.product=sku and o.mode=stripe_mode and o.stripe_subscription is not null))
 then return jsonb_build_object('state','trial-required'); end if;
 insert into private.cleanma_standalone_orders(company_id,owner_id,product,quantity,price_id,mode)
 values(target_company,actor,sku,qty,configured_price,stripe_mode)
 on conflict(company_id,product,mode) where status<>'closed' do nothing returning id into result;
 select * into existing from private.cleanma_standalone_orders o where o.company_id=target_company
  and o.product=sku and o.mode=stripe_mode and o.status<>'closed';
 if not found then return jsonb_build_object('state','retry'); end if;
 if existing.status='pending' and (existing.owner_id<>actor or existing.quantity<>qty or existing.price_id<>configured_price)
  then return jsonb_build_object('state','checkout-in-progress'); end if;
 return jsonb_build_object('state',existing.status,'id',existing.id,'session',existing.checkout_session,
  'customer',existing.stripe_customer,'createdAt',existing.created_at);
end;
$$;

create function public.cleanma_standalone_checkout_record(order_id uuid, stripe_mode text)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',id,'session',checkout_session,'product',product,'quantity',quantity,
  'price',price_id,'mode',mode,'subscription',stripe_subscription,'customer',stripe_customer)
 from private.cleanma_standalone_orders where id=order_id and mode=stripe_mode;
$$;
revoke all on function public.cleanma_standalone_reserve_checkout(uuid,uuid,text,integer,text,text),
 public.cleanma_standalone_checkout_record(uuid,text) from public,anon,authenticated;
grant execute on function public.cleanma_standalone_reserve_checkout(uuid,uuid,text,integer,text,text),
 public.cleanma_standalone_checkout_record(uuid,text) to service_role;

-- Cancellation access stays available if new sales or trials are paused.
create function public.cleanma_standalone_management_customer(
 target_company uuid, actor uuid, sku text, stripe_mode text
) returns text language sql stable security definer set search_path='' as $$
 select o.stripe_customer from private.cleanma_standalone_orders o
 where o.company_id=target_company and o.product=sku and o.mode=stripe_mode
   and o.status in ('active','past_due') and o.stripe_subscription is not null
   and exists (select 1 from public.profiles p join auth.users u on u.id=p.id
    where p.id=actor and p.company_id=target_company and p.role='owner' and p.is_active
    and u.email_confirmed_at is not null and not u.is_anonymous
    and (u.banned_until is null or u.banned_until<=now()));
$$;
revoke all on function public.cleanma_standalone_management_customer(uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.cleanma_standalone_management_customer(uuid,uuid,text,text) to service_role;
