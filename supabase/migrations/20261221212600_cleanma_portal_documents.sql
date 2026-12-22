-- Explicitly shared standalone PDFs. Metadata and bytes stay private; guest
-- downloads require a current, matching bearer link on every request.
create table private.cleanma_standalone_portal_documents (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null,
  customer_id uuid not null,
  category text not null check (category in ('contract','certificate','invoice','other')),
  title text not null check (length(btrim(title)) between 1 and 120),
  contents bytea not null check (octet_length(contents) between 6 and 2097152),
  created_at timestamptz not null default now(),
  foreign key(company_id,customer_id) references public.clients(company_id,id) on delete cascade
);
create index cleanma_portal_document_customer on private.cleanma_standalone_portal_documents(company_id,customer_id,created_at desc,id);
alter table private.cleanma_standalone_portal_documents enable row level security;
revoke all on private.cleanma_standalone_portal_documents from public,anon,authenticated;

create function public.cleanma_standalone_portal_upload_document(
  customer uuid, document_title text, document_category text, pdf_base64 text
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare company uuid := private.cleanma_require_standalone_product('branded_client_portal');
declare payload bytea; out_id uuid;
begin
  if document_title is null or length(btrim(document_title)) not between 1 and 120
    or document_category is null or document_category not in ('contract','certificate','invoice','other')
    or pdf_base64 is null or length(pdf_base64) not between 8 and 2796204 then
    raise exception 'Choose a valid PDF, title and category.' using errcode='22023';
  end if;
  if not exists (select 1 from public.clients c where c.company_id=company and c.id=customer and not c.is_archived) then
    raise exception 'Customer not available.' using errcode='22023';
  end if;
  payload := decode(pdf_base64,'base64');
  if octet_length(payload) not between 6 and 2097152 or substring(payload from 1 for 5) <> decode('255044462d','hex') then
    raise exception 'Choose a PDF under 2 MB.' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('cleanma-portal-documents:' || company::text,0));
  if (select count(*) from private.cleanma_standalone_portal_documents d where d.company_id=company)>=100
    or (select count(*) from private.cleanma_standalone_portal_documents d where d.company_id=company and d.customer_id=customer)>=20 then
    raise exception 'Document limit reached. Remove a shared document first.' using errcode='22023';
  end if;
  insert into private.cleanma_standalone_portal_documents(company_id,customer_id,category,title,contents)
    values(company,customer,document_category,btrim(document_title),payload) returning id into out_id;
  return out_id;
end;
$$;

create function public.cleanma_standalone_portal_owner_documents(customer uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with actor as (select private.cleanma_require_standalone_product('branded_client_portal') company)
  select coalesce(jsonb_agg(jsonb_build_object('id',d.id,'title',d.title,'category',d.category,'created_at',d.created_at)
    order by d.created_at desc,d.id),'[]'::jsonb)
  from actor a join public.clients c on c.company_id=a.company and c.id=customer and not c.is_archived
  join private.cleanma_standalone_portal_documents d on d.company_id=c.company_id and d.customer_id=c.id;
$$;

create function public.cleanma_standalone_portal_remove_document(document uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare company uuid := private.cleanma_require_standalone_product('branded_client_portal');
begin
  delete from private.cleanma_standalone_portal_documents d where d.id=document and d.company_id=company;
  return found;
end;
$$;

create function public.cleanma_standalone_portal_client_documents(access_token uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce((
    select jsonb_agg(jsonb_build_object('id',d.id,'title',d.title,'category',d.category,'created_at',d.created_at)
      order by d.created_at desc,d.id)
    from private.cleanma_standalone_portal_documents d where d.company_id=l.company_id and d.customer_id=l.client_id
  ),'[]'::jsonb)
  from public.client_portal_links l
  join private.cleanma_standalone_portal_links p on p.link_id=l.id
  join public.clients c on c.company_id=l.company_id and c.id=l.client_id
  where l.token=access_token and l.revoked_at is null and l.expires_at>now() and not c.is_archived
    and private.cleanma_standalone_product_quantity(l.company_id,'branded_client_portal')>0;
$$;

create function public.cleanma_standalone_portal_download_document(access_token uuid, document uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('title',d.title,'contents',replace(encode(d.contents,'base64'),chr(10),''))
  from public.client_portal_links l
  join private.cleanma_standalone_portal_links p on p.link_id=l.id
  join public.clients c on c.company_id=l.company_id and c.id=l.client_id
  join private.cleanma_standalone_portal_documents d on d.company_id=l.company_id and d.customer_id=l.client_id and d.id=document
  where l.token=access_token and l.revoked_at is null and l.expires_at>now() and not c.is_archived
    and private.cleanma_standalone_product_quantity(l.company_id,'branded_client_portal')>0;
$$;
revoke all on function public.cleanma_standalone_portal_upload_document(uuid,text,text,text),
  public.cleanma_standalone_portal_owner_documents(uuid),public.cleanma_standalone_portal_remove_document(uuid),
  public.cleanma_standalone_portal_client_documents(uuid),public.cleanma_standalone_portal_download_document(uuid,uuid)
  from public,anon,authenticated;
grant execute on function public.cleanma_standalone_portal_upload_document(uuid,text,text,text),
  public.cleanma_standalone_portal_owner_documents(uuid),public.cleanma_standalone_portal_remove_document(uuid) to authenticated;
grant execute on function public.cleanma_standalone_portal_client_documents(uuid),
  public.cleanma_standalone_portal_download_document(uuid,uuid) to anon,authenticated;
