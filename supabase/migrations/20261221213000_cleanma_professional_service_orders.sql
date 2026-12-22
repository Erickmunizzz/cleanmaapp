-- Independent paid services. Do not grant client access to private briefs.
create table private.cleanma_service_orders (
 id uuid primary key,
 company_id uuid not null,
 owner_id uuid not null,
 service text not null check (service in ('custom-reporting','new-website','website-modernisation')),
 brief text not null check (char_length(btrim(brief)) between 20 and 1150),
 website text check (website is null or (char_length(website)<=260 and website ~ '^https?://')),
 stripe_mode text not null check (stripe_mode in ('test','live')),
 price text not null check (price ~ '^price_[A-Za-z0-9_]+$'),
 amount integer not null check (amount between 1 and 99999999),
 stripe_session text unique,
 state text not null default 'pending' check (state in ('pending','paid','failed','expired')),
 created_at timestamptz not null default now(),
 paid_at timestamptz,
 check ((website is not null)=(service='website-modernisation')),
 check (stripe_session is null or stripe_session ~ ('^cs_'||stripe_mode||'_[A-Za-z0-9_]+$'))
);
alter table private.cleanma_service_orders enable row level security;
revoke all on private.cleanma_service_orders from public, anon, authenticated;
create unique index cleanma_service_one_pending on private.cleanma_service_orders
 (company_id,service,stripe_mode) where state='pending';

create function public.cleanma_service_reserve(order_id uuid,target_company uuid,actor uuid,service_slug text,
 description text,current_website text,price_id text,amount_pence integer,stripe_mode text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare stored private.cleanma_service_orders%rowtype;
begin
 if not exists(select 1 from public.profiles p where p.id=actor and p.company_id=target_company
   and p.role::text='owner' and p.is_active) then
   raise exception 'SERVICE_OWNER_REQUIRED' using errcode='42501';
 end if;
 insert into private.cleanma_service_orders(id,company_id,owner_id,service,brief,website,stripe_mode,price,amount)
 values(order_id,target_company,actor,service_slug,description,current_website,stripe_mode,price_id,amount_pence)
 on conflict do nothing;
 select o.* into stored from private.cleanma_service_orders o where o.id=order_id;
 if not found then
   select o.* into stored from private.cleanma_service_orders o where o.company_id=target_company and
    o.service=service_slug and o.stripe_mode=cleanma_service_reserve.stripe_mode and o.state='pending';
   if not found then return jsonb_build_object('state','retry'); end if;
 end if;
 if stored.company_id<>target_company or stored.owner_id<>actor or stored.service<>service_slug
  or stored.brief<>description or stored.website is distinct from current_website
  or stored.price<>price_id or stored.stripe_mode<>stripe_mode or stored.amount<>amount_pence then
    raise exception 'SERVICE_BRIEF_CONFLICT' using errcode='23505';
 end if;
 return jsonb_build_object('id',stored.id,'state',stored.state,'session',stored.stripe_session,'createdAt',stored.created_at);
end;
$$;

create function public.cleanma_service_bind(order_id uuid,session_id text,price_id text,stripe_mode text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 update private.cleanma_service_orders o set stripe_session=session_id
  where o.id=order_id and o.price=price_id and o.stripe_mode=cleanma_service_bind.stripe_mode
  and (o.stripe_session=session_id or (o.stripe_session is null and o.state='pending'));
 return found;
end;
$$;

create function public.cleanma_service_get(order_id uuid,stripe_mode text)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('session',o.stripe_session,'price',o.price,'amount',o.amount)
 from private.cleanma_service_orders o where o.id=order_id and o.stripe_mode=cleanma_service_get.stripe_mode
$$;

create function public.cleanma_service_update(order_id uuid,session_id text,stripe_mode text,next_state text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if next_state not in ('paid','expired','failed') then return false; end if;
 update private.cleanma_service_orders o
  set state=case when o.state='paid' then 'paid' else next_state end,
      paid_at=case when next_state='paid' then coalesce(o.paid_at,now()) else o.paid_at end
  where o.id=order_id and o.stripe_session=session_id and o.stripe_mode=cleanma_service_update.stripe_mode;
 return found;
end;
$$;
revoke all on function public.cleanma_service_reserve(uuid,uuid,uuid,text,text,text,text,integer,text),
 public.cleanma_service_bind(uuid,text,text,text),public.cleanma_service_get(uuid,text),
 public.cleanma_service_update(uuid,text,text,text) from public, anon, authenticated;
grant execute on function public.cleanma_service_reserve(uuid,uuid,uuid,text,text,text,text,integer,text),
 public.cleanma_service_bind(uuid,text,text,text),public.cleanma_service_get(uuid,text),
 public.cleanma_service_update(uuid,text,text,text) to service_role;
