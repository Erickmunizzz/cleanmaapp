-- Direct, one-time client invoice payments, separate from SaaS billing.
create table private.cleanma_portal_invoice_orders (
 id uuid primary key default gen_random_uuid(),
 invoice_id uuid references public.invoices(id) on delete set null,
 company_id uuid not null,
 customer_id uuid not null,
 amount_pence integer not null check(amount_pence between 100 and 99999999),
 account text not null check(account ~ '^acct_[A-Za-z0-9]+$'),
 mode text not null check(mode in ('test','live')),
 state text not null default 'open' check(state in ('open','paid','failed','expired')),
 created_at timestamptz not null default now(),
 session_id text unique,
 paid_at timestamptz,
 check(session_id is null or session_id ~ ('^cs_'||mode||'_[A-Za-z0-9_]+$'))
);
create unique index cleanma_portal_one_invoice_checkout on private.cleanma_portal_invoice_orders(invoice_id)
 where state in ('open','paid');
alter table private.cleanma_portal_invoice_orders enable row level security;
revoke all on private.cleanma_portal_invoice_orders from public,anon,authenticated;

-- While a provider can still accept payment, the amount and payee/customer cannot change.
create function private.cleanma_guard_invoice_checkout() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_op='DELETE' or new.company_id is distinct from old.company_id or new.customer_id is distinct from old.customer_id
   or new.amount is distinct from old.amount or new.status not in ('sent','overdue') then
   if exists(select 1 from private.cleanma_portal_invoice_orders o where o.invoice_id=old.id and o.state='open') then
     raise exception 'Invoice payment is pending; wait for payment or expiration.' using errcode='55000';
   end if;
 end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end;
$$;
revoke all on function private.cleanma_guard_invoice_checkout() from public,anon,authenticated;
create trigger cleanma_guard_invoice_checkout before update of company_id,customer_id,amount,status or delete
on public.invoices for each row execute function private.cleanma_guard_invoice_checkout();

create function public.cleanma_portal_invoice_payment_store(action text, payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 access_value uuid := (payload->>'token')::uuid;
 order_ref uuid := (payload->>'order_id')::uuid;
 ref text := payload->>'invoice_number';
 expected_account text := payload->>'account';
 expected_mode text := payload->>'mode';
 expected_session text := payload->>'session_id';
 next_state text := payload->>'state';
 invoice_row public.invoices%rowtype;
 stored private.cleanma_portal_invoice_orders%rowtype;
 connected text;
begin
 if action in ('availability','preview','reserve') then
  select c.stripe_account_id into connected
  from public.client_portal_links l
  join private.cleanma_standalone_portal_links sp on sp.link_id=l.id
  join public.clients u on u.company_id=l.company_id and u.id=l.client_id and not u.is_archived
  join public.companies c on c.id=l.company_id
  where l.token=access_value and l.expires_at>now() and l.revoked_at is null and c.stripe_account_id is not null
    and private.cleanma_standalone_product_quantity(l.company_id,'branded_client_portal')>0;
  if action='availability' then return jsonb_build_object('enabled',connected is not null); end if;
  if connected is null or expected_mode not in ('test','live') then return null; end if;

  select i.* into invoice_row
  from public.client_portal_links l
  join private.cleanma_standalone_portal_links sp on sp.link_id=l.id
  join public.clients u on u.company_id=l.company_id and u.id=l.client_id and not u.is_archived
  join private.cleanma_portal_invoice_publications p on p.company_id=l.company_id and p.customer_id=l.client_id
  join public.invoices i on i.id=p.invoice_id and i.company_id=p.company_id and i.customer_id=p.customer_id
  join public.companies c on c.id=i.company_id and c.stripe_account_id=connected
  where l.token=access_value and l.expires_at>now() and l.revoked_at is null
    and private.cleanma_standalone_product_quantity(l.company_id,'branded_client_portal')>0
    and i.invoice_number=ref and i.status in ('sent','overdue') and i.amount between 1 and 999999.99
  for update of i;
  if not found then return null; end if;
  if action='preview' then return jsonb_build_object('account',connected,'company',invoice_row.company_id); end if;
  if expected_account is distinct from connected then return null; end if;
  insert into private.cleanma_portal_invoice_orders(invoice_id,company_id,customer_id,amount_pence,account,mode)
    values(invoice_row.id,invoice_row.company_id,invoice_row.customer_id,(invoice_row.amount*100)::integer,connected,expected_mode)
    on conflict do nothing;
  select * into stored from private.cleanma_portal_invoice_orders o where o.invoice_id=invoice_row.id
    and o.company_id=invoice_row.company_id and o.customer_id=invoice_row.customer_id
    and o.amount_pence=(invoice_row.amount*100)::integer and o.account=connected and o.mode=expected_mode and o.state='open';
  if not found then return null; end if;
 elsif action='bind' then
  if expected_session is null or expected_session !~ ('^cs_'||expected_mode||'_[A-Za-z0-9_]+$') then return 'false'::jsonb; end if;
  update private.cleanma_portal_invoice_orders o set session_id=expected_session
   where o.id=order_ref and o.mode=expected_mode and o.account=expected_account
   and o.state='open' and (o.session_id is null or o.session_id=expected_session);
  return to_jsonb(found);
 elsif action in ('snapshot','settle') then
  select * into stored from private.cleanma_portal_invoice_orders o
   where o.id=order_ref and o.mode=expected_mode and o.account=expected_account and o.session_id=expected_session;
  if not found then return null; end if;
  if action='settle' then
   if next_state not in ('paid','failed','expired') then return 'false'::jsonb; end if;
   select i.* into invoice_row from public.invoices i where i.id=stored.invoice_id for update;
   if not found then return 'false'::jsonb; end if;
   select * into stored from private.cleanma_portal_invoice_orders o where o.id=order_ref for update;
   if stored.state='paid' or stored.state=next_state then return 'true'::jsonb; end if;
   if stored.state<>'open' then return 'false'::jsonb; end if;
   if next_state='paid' and (invoice_row.status not in ('sent','overdue') or invoice_row.company_id<>stored.company_id
       or invoice_row.customer_id<>stored.customer_id or invoice_row.amount*100<>stored.amount_pence) then
     raise exception 'Invoice changed while payment was pending.' using errcode='55000';
   end if;
   update private.cleanma_portal_invoice_orders set state=next_state,
     paid_at=case when next_state='paid' then now() else null end where id=order_ref;
   if next_state='paid' then update public.invoices set status='paid' where id=invoice_row.id; end if;
   return 'true'::jsonb;
  end if;
 else
  return null;
 end if;
 return jsonb_build_object('id',stored.id,'company',stored.company_id,'account',stored.account,
   'mode',stored.mode,'amount',stored.amount_pence,'session',stored.session_id,'state',stored.state,'createdAt',stored.created_at);
end;
$$;
revoke all on function public.cleanma_portal_invoice_payment_store(text,jsonb) from public,anon,authenticated;
grant execute on function public.cleanma_portal_invoice_payment_store(text,jsonb) to service_role;
