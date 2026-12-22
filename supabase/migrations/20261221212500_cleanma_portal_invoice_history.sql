-- Owners must explicitly publish each invoice before its summary can be seen
-- through the same customer's standalone link. Drafts are never disclosed.
create table private.cleanma_portal_invoice_publications (
  invoice_id uuid primary key references public.invoices(id) on delete cascade,
  company_id uuid not null,
  customer_id uuid not null,
  published_at timestamptz not null default now(),
  foreign key(company_id,customer_id) references public.clients(company_id,id) on delete cascade
);
create index cleanma_portal_invoice_customer on private.cleanma_portal_invoice_publications(company_id,customer_id);
alter table private.cleanma_portal_invoice_publications enable row level security;
revoke all on private.cleanma_portal_invoice_publications from public,anon,authenticated;

create function public.cleanma_standalone_owner_portal_invoices(customer uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with actor as (select private.cleanma_require_standalone_product('branded_client_portal') as company)
  select coalesce(jsonb_agg(to_jsonb(v) order by v.due_date desc,v.id),'[]'::jsonb)
  from (
    select i.id,i.invoice_number,i.amount,i.status,i.due_date,(p.invoice_id is not null) as published
    from actor a join public.clients c on c.company_id=a.company and c.id=customer and not c.is_archived
    join public.invoices i on i.company_id=a.company and i.customer_id=c.id
    left join private.cleanma_portal_invoice_publications p
      on p.invoice_id=i.id and p.company_id=i.company_id and p.customer_id=i.customer_id
    where i.status in ('sent','overdue','paid')
    order by i.due_date desc,i.id limit 100
  ) v;
$$;

create function public.cleanma_standalone_share_portal_invoice(invoice uuid, publish boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare actor uuid := private.cleanma_require_standalone_product('branded_client_portal');
declare record_company uuid; record_customer uuid;
begin
  if publish is null then return false; end if;
  if not publish then
    delete from private.cleanma_portal_invoice_publications p where p.invoice_id=invoice and p.company_id=actor;
    return found;
  end if;
  select i.company_id,i.customer_id into record_company,record_customer
  from public.invoices i join public.clients c on c.company_id=i.company_id and c.id=i.customer_id
  where i.id=invoice and i.company_id=actor and i.status in ('sent','overdue','paid') and not c.is_archived
  for share of i,c;
  if not found then return false; end if;
  insert into private.cleanma_portal_invoice_publications(invoice_id,company_id,customer_id)
  values(invoice,record_company,record_customer)
  on conflict(invoice_id) do update set company_id=excluded.company_id,customer_id=excluded.customer_id;
  return true;
end;
$$;

-- Changed recipients or a reversion to draft revoke old publication; moving
-- an invoice back later must not quietly grant access again.
create function private.cleanma_revoke_changed_portal_invoice()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.company_id is distinct from old.company_id or new.customer_id is distinct from old.customer_id
     or (new.status='draft' and old.status is distinct from new.status) then
    delete from private.cleanma_portal_invoice_publications p where p.invoice_id=old.id;
  end if;
  return new;
end;
$$;
revoke all on function private.cleanma_revoke_changed_portal_invoice() from public,anon,authenticated;
create trigger cleanma_revoke_changed_portal_invoice after update of company_id,customer_id,status
  on public.invoices for each row execute function private.cleanma_revoke_changed_portal_invoice();

create function public.cleanma_standalone_external_portal_invoices(access_token uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce((
    select jsonb_agg(to_jsonb(v) order by v.due_date desc,v.invoice_number) from (
      select i.invoice_number,i.amount,i.status,i.due_date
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
revoke all on function public.cleanma_standalone_owner_portal_invoices(uuid),
  public.cleanma_standalone_share_portal_invoice(uuid,boolean),
  public.cleanma_standalone_external_portal_invoices(uuid) from public,anon,authenticated;
grant execute on function public.cleanma_standalone_owner_portal_invoices(uuid),
  public.cleanma_standalone_share_portal_invoice(uuid,boolean) to authenticated;
grant execute on function public.cleanma_standalone_external_portal_invoices(uuid) to anon,authenticated;
