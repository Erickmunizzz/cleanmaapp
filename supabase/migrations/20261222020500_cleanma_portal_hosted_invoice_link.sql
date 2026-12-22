-- Optional owner-supplied live Stripe hosted invoice; never opens a charge from CleanMa.
-- Deleting/unsharing a publication or reassigning an invoice removes its payment URL.
alter table private.cleanma_portal_invoice_publications
  add column hosted_payment_url text check (
    hosted_payment_url is null or (
      length(hosted_payment_url) <= 700 and hosted_payment_url ~
      '^https://invoice[.]stripe[.]com/i/acct_[A-Za-z0-9]+/live_[A-Za-z0-9_-]+([?]s=[A-Za-z0-9_-]+)?$'
    )
  );

create function public.cleanma_set_portal_hosted_invoice(invoice uuid, payment_url text, confirmed boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare actor uuid := private.cleanma_require_standalone_product('branded_client_portal');
declare link text := nullif(btrim(payment_url),'');
begin
  if link is not null and (confirmed is not true or length(link)>700 or link !~
    '^https://invoice[.]stripe[.]com/i/acct_[A-Za-z0-9]+/live_[A-Za-z0-9_-]+([?]s=[A-Za-z0-9_-]+)?$')
  then raise exception 'Confirm a valid live Stripe invoice link.' using errcode='22023'; end if;
  perform 1 from public.invoices i join public.clients c on c.company_id=i.company_id and c.id=i.customer_id
    where i.id=invoice and i.company_id=actor and not c.is_archived
      and (link is null or i.status in ('sent','overdue')) for share of i,c;
  if not found then return false; end if;
  update private.cleanma_portal_invoice_publications p set hosted_payment_url=link
  from public.invoices i
  where p.invoice_id=invoice and p.company_id=actor and i.id=p.invoice_id
    and i.company_id=p.company_id and i.customer_id=p.customer_id;
  return found;
end $$;

create or replace function public.cleanma_standalone_owner_portal_invoices(customer uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with actor as (select private.cleanma_require_standalone_product('branded_client_portal') as company)
  select coalesce(jsonb_agg(to_jsonb(v) order by v.due_date desc,v.id),'[]'::jsonb)
  from (
    select i.id,i.invoice_number,i.amount,i.status,i.due_date,(p.invoice_id is not null) as published,p.hosted_payment_url
    from actor a join public.clients c on c.company_id=a.company and c.id=customer and not c.is_archived
    join public.invoices i on i.company_id=a.company and i.customer_id=c.id
    left join private.cleanma_portal_invoice_publications p
      on p.invoice_id=i.id and p.company_id=i.company_id and p.customer_id=i.customer_id
    where i.status in ('sent','overdue','paid')
    order by i.due_date desc,i.id limit 100
  ) v;
$$;

create or replace function public.cleanma_standalone_external_portal_invoices(access_token uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce((
    select jsonb_agg(to_jsonb(v) order by v.due_date desc,v.invoice_number) from (
      select i.invoice_number,i.amount,i.status,i.due_date,
        case when i.status in ('sent','overdue') then p.hosted_payment_url end as hosted_payment_url
      from private.cleanma_portal_invoice_publications p
      join public.invoices i on i.id=p.invoice_id and i.company_id=p.company_id and i.customer_id=p.customer_id
      where p.company_id=l.company_id and p.customer_id=l.client_id
        and i.status in ('sent','overdue','paid')
      order by i.due_date desc,i.invoice_number limit 100
    ) v
  ),'[]'::jsonb)
  from public.client_portal_links l
  join private.cleanma_standalone_portal_links sp on sp.link_id=l.id
  join public.clients c on c.company_id=l.company_id and c.id=l.client_id
  where l.token=access_token and l.expires_at>now() and l.revoked_at is null and not c.is_archived
    and private.cleanma_standalone_product_quantity(l.company_id,'branded_client_portal')>0;
$$;

revoke all on function public.cleanma_set_portal_hosted_invoice(uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.cleanma_set_portal_hosted_invoice(uuid,text,boolean) to authenticated;
