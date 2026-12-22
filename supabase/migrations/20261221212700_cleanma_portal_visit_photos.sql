-- Owner-published before/after pairs are separate from private Cleaner photos.
create table private.cleanma_portal_visit_photo_pairs (
  visit_id uuid primary key references private.cleanma_standalone_portal_visits(id) on delete cascade,
  company_id uuid not null references public.companies(id) on delete cascade,
  before_jpeg bytea not null check(octet_length(before_jpeg) between 8 and 262144),
  after_jpeg bytea not null check(octet_length(after_jpeg) between 8 and 262144)
);
create index cleanma_visit_photo_company on private.cleanma_portal_visit_photo_pairs(company_id);
alter table private.cleanma_portal_visit_photo_pairs enable row level security;
revoke all on private.cleanma_portal_visit_photo_pairs from public,anon,authenticated;

create function public.cleanma_standalone_portal_owner_photo_pairs()
returns jsonb language sql stable security definer set search_path = '' as $$
  with actor as (select private.cleanma_require_standalone_product('branded_client_portal') company)
  select coalesce(jsonb_agg(p.visit_id),'[]'::jsonb) from actor a
  join private.cleanma_portal_visit_photo_pairs p on p.company_id=a.company;
$$;

create function public.cleanma_standalone_portal_publish_photos(visit uuid,before_photo text,after_photo text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare company uuid := private.cleanma_require_standalone_product('branded_client_portal');
declare one bytea; two bytea;
begin
  if before_photo is null or after_photo is null or length(before_photo) not between 12 and 349528
    or length(after_photo) not between 12 and 349528 then return false; end if;
  perform 1 from private.cleanma_standalone_portal_visits v
    join public.clients c on c.company_id=v.company_id and c.id=v.customer_id and not c.is_archived
    where v.id=visit and v.company_id=company and v.status='completed' for share of v,c;
  if not found then return false; end if;
  one := decode(before_photo,'base64'); two := decode(after_photo,'base64');
  if octet_length(one) not between 8 and 262144 or octet_length(two) not between 8 and 262144
    or substring(one from 1 for 3) <> decode('ffd8ff','hex') or substring(two from 1 for 3) <> decode('ffd8ff','hex')
    or substring(one from octet_length(one)-1 for 2) <> decode('ffd9','hex')
    or substring(two from octet_length(two)-1 for 2) <> decode('ffd9','hex') then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended('cleanma-portal-photo-pairs:' || company::text,0));
  if not exists(select 1 from private.cleanma_portal_visit_photo_pairs p where p.visit_id=visit)
    and (select count(*) from private.cleanma_portal_visit_photo_pairs p where p.company_id=company)>=100 then
    raise exception 'Photo limit reached. Remove an existing pair first.' using errcode='22023';
  end if;
  insert into private.cleanma_portal_visit_photo_pairs(visit_id,company_id,before_jpeg,after_jpeg)
    values(visit,company,one,two) on conflict(visit_id) do update
      set before_jpeg=excluded.before_jpeg,after_jpeg=excluded.after_jpeg
      where cleanma_portal_visit_photo_pairs.company_id=excluded.company_id;
  return found;
end;
$$;

create function public.cleanma_standalone_portal_remove_photos(visit uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare company uuid := private.cleanma_require_standalone_product('branded_client_portal');
begin
  delete from private.cleanma_portal_visit_photo_pairs p where p.visit_id=visit and p.company_id=company;
  return found;
end;
$$;

create function public.cleanma_standalone_portal_client_photo_pairs(access_token uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce((select jsonb_agg(v.id) from private.cleanma_portal_visit_photo_pairs a
    join private.cleanma_standalone_portal_visits v on v.id=a.visit_id and v.company_id=a.company_id
    where v.company_id=l.company_id and v.customer_id=l.client_id and v.status='completed'),'[]'::jsonb)
  from public.client_portal_links l
  join private.cleanma_standalone_portal_links p on p.link_id=l.id
  join public.clients c on c.company_id=l.company_id and c.id=l.client_id
  where l.token=access_token and l.revoked_at is null and l.expires_at>now() and not c.is_archived
    and private.cleanma_standalone_product_quantity(l.company_id,'branded_client_portal')>0;
$$;

create function public.cleanma_standalone_portal_read_photos(access_token uuid,visit uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('before',replace(encode(a.before_jpeg,'base64'),chr(10),''),
    'after',replace(encode(a.after_jpeg,'base64'),chr(10),''))
  from public.client_portal_links l
  join private.cleanma_standalone_portal_links p on p.link_id=l.id
  join public.clients c on c.company_id=l.company_id and c.id=l.client_id
  join private.cleanma_standalone_portal_visits v
    on v.company_id=l.company_id and v.customer_id=l.client_id and v.id=visit and v.status='completed'
  join private.cleanma_portal_visit_photo_pairs a on a.visit_id=v.id and a.company_id=v.company_id
  where l.token=access_token and l.revoked_at is null and l.expires_at>now() and not c.is_archived
    and private.cleanma_standalone_product_quantity(l.company_id,'branded_client_portal')>0;
$$;
revoke all on function public.cleanma_standalone_portal_owner_photo_pairs(),
  public.cleanma_standalone_portal_publish_photos(uuid,text,text),public.cleanma_standalone_portal_remove_photos(uuid),
  public.cleanma_standalone_portal_client_photo_pairs(uuid),public.cleanma_standalone_portal_read_photos(uuid,uuid)
  from public,anon,authenticated;
grant execute on function public.cleanma_standalone_portal_owner_photo_pairs(),
  public.cleanma_standalone_portal_publish_photos(uuid,text,text),public.cleanma_standalone_portal_remove_photos(uuid) to authenticated;
grant execute on function public.cleanma_standalone_portal_client_photo_pairs(uuid),
  public.cleanma_standalone_portal_read_photos(uuid,uuid) to anon,authenticated;
