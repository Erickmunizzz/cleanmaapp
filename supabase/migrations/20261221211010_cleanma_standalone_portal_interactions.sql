-- Standalone-only customer inbox. Guest capability is a currently-valid
-- customer-specific bearer link, never a client-supplied company or customer ID.
create table private.cleanma_portal_interactions (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  customer_id uuid not null,
  visit_id uuid references private.cleanma_standalone_portal_visits(id) on delete cascade,
  request_key uuid not null,
  action text not null check (action in ('service','feedback','issue','reschedule','cancel')),
  message text not null,
  rating integer,
  photo_jpeg bytea,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  foreign key (company_id,customer_id) references public.clients(company_id,id) on delete cascade,
  unique (company_id,customer_id,request_key),
  check (length(message) <= 2000 and (action='feedback' or length(message)>=5)),
  check ((action='feedback' and rating is not null and rating between 1 and 5)
      or (action<>'feedback' and rating is null)),
  check (photo_jpeg is null or (action='issue' and octet_length(photo_jpeg) between 4 and 262144))
);
create index cleanma_portal_interactions_customer_time on private.cleanma_portal_interactions(company_id,customer_id,created_at desc);
create index cleanma_portal_interactions_owner_queue on private.cleanma_portal_interactions(company_id,reviewed_at,created_at desc,id);
create unique index cleanma_portal_interactions_feedback_once on private.cleanma_portal_interactions(visit_id) where action='feedback';
create unique index cleanma_portal_interactions_pending_change on private.cleanma_portal_interactions(visit_id)
  where action in ('reschedule','cancel') and reviewed_at is null;
alter table private.cleanma_portal_interactions enable row level security;
revoke all on private.cleanma_portal_interactions from public,anon,authenticated;

create function private.cleanma_portal_interaction_link(access_token uuid)
returns public.client_portal_links language sql stable set search_path='' as $$
  select l.* from public.client_portal_links l
  join private.cleanma_standalone_portal_links p on p.link_id=l.id
  join public.clients c on c.company_id=l.company_id and c.id=l.client_id and not c.is_archived
  where l.token=access_token and l.revoked_at is null and l.expires_at>now()
    and private.cleanma_standalone_product_quantity(l.company_id,'branded_client_portal')>0;
$$;
revoke all on function private.cleanma_portal_interaction_link(uuid) from public,anon,authenticated;

create function public.cleanma_standalone_portal_interaction_status(access_token uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select (private.cleanma_portal_interaction_link(access_token)).id is not null;
$$;

create function public.cleanma_standalone_portal_submit_interaction(
  access_token uuid, request_key uuid, kind text, visit uuid, detail text, stars integer, photo_base64 text
) returns text language plpgsql security definer set search_path='' as $$
declare
  link_row public.client_portal_links;
  visit_row private.cleanma_standalone_portal_visits;
  message_text text := btrim(coalesce(detail,''));
  jpeg bytea;
begin
  link_row := private.cleanma_portal_interaction_link(access_token);
  if link_row.id is null then return 'unavailable'; end if;
  -- Serialize submissions for this customer even across replacement links. This
  -- lock does not alter the existing portal link, visit or branch workflows.
  perform 1 from public.clients c where c.company_id=link_row.company_id
    and c.id=link_row.client_id and not c.is_archived for no key update;
  if not found then return 'unavailable'; end if;
  -- Lock the validated link so revocation cannot race an accepted submission.
  perform 1 from public.client_portal_links l where l.id=link_row.id
    and l.revoked_at is null and l.expires_at>clock_timestamp() for share;
  if not found or (private.cleanma_portal_interaction_link(access_token)).id is null then return 'unavailable'; end if;

  if request_key is null or kind is null or kind not in ('service','feedback','issue','reschedule','cancel')
     or length(message_text)>2000 or (kind<>'feedback' and length(message_text)<5)
     or (kind='feedback' and (stars is null or stars not between 1 and 5))
     or (kind<>'feedback' and stars is not null)
     or (photo_base64 is not null and kind<>'issue')
     or (kind='service' and visit is not null)
     or (kind in ('feedback','reschedule','cancel') and visit is null) then return 'invalid'; end if;

  if exists (select 1 from private.cleanma_portal_interactions i where i.company_id=link_row.company_id
    and i.customer_id=link_row.client_id and i.request_key=cleanma_standalone_portal_submit_interaction.request_key) then
    return 'submitted';
  end if;

  if visit is not null then
    select v.* into visit_row from private.cleanma_standalone_portal_visits v
      where v.id=visit and v.company_id=link_row.company_id and v.customer_id=link_row.client_id for share;
    if not found then return 'invalid'; end if;
    if kind='feedback' and visit_row.status<>'completed' then return 'invalid'; end if;
    if kind in ('reschedule','cancel') and (visit_row.status<>'scheduled' or visit_row.scheduled_date<=now()) then return 'invalid'; end if;
    if kind='feedback' and exists (select 1 from private.cleanma_portal_interactions i where i.visit_id=visit and i.action='feedback') then return 'already_sent'; end if;
    if kind in ('reschedule','cancel') and exists (select 1 from private.cleanma_portal_interactions i where i.visit_id=visit
      and i.action in ('reschedule','cancel') and i.reviewed_at is null) then return 'already_sent'; end if;
  end if;

  if (select count(*) from private.cleanma_portal_interactions i where i.company_id=link_row.company_id
    and i.customer_id=link_row.client_id and i.created_at>=now()-interval '1 hour')>=6
    or (select count(*) from private.cleanma_portal_interactions i where i.company_id=link_row.company_id
    and i.customer_id=link_row.client_id and i.created_at>=now()-interval '1 day')>=16 then return 'rate_limited'; end if;

  if photo_base64 is not null then
    if octet_length(photo_base64) not between 8 and 349528 or photo_base64 !~ '^[A-Za-z0-9+/]+={0,2}$' then return 'invalid_photo'; end if;
    begin
      jpeg := decode(photo_base64,'base64');
    exception when invalid_parameter_value or invalid_text_representation then return 'invalid_photo';
    end;
    -- Only store bounded JPEG; never expose this as HTML, an arbitrary browser
    -- type, a public bucket, a URL received from a customer, or a download.
    if octet_length(jpeg) not between 4 and 262144 then return 'invalid_photo'; end if;
    if substring(jpeg from 1 for 3)<>decode('ffd8ff','hex') or
       substring(jpeg from octet_length(jpeg)-1 for 2)<>decode('ffd9','hex') then return 'invalid_photo'; end if;
  end if;

  insert into private.cleanma_portal_interactions(company_id,customer_id,visit_id,request_key,action,message,rating,photo_jpeg)
    values (link_row.company_id,link_row.client_id,visit,request_key,kind,message_text,stars,jpeg);
  return 'submitted';
end;
$$;

create function public.cleanma_standalone_portal_interaction_inbox(page_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare company uuid := private.cleanma_require_standalone_product('branded_client_portal');
begin
  if page_offset is null or page_offset not between 0 and 100000 then raise exception 'Invalid page' using errcode='22023'; end if;
  return coalesce((select jsonb_agg(to_jsonb(x) order by x.reviewed_at nulls first,x.created_at desc,x.id)
    from (select i.id,i.action,i.message,i.rating,i.created_at,i.reviewed_at, i.photo_jpeg is not null as has_photo,
      c.name as customer_name,v.title as visit_title
      from private.cleanma_portal_interactions i
      join public.clients c on c.company_id=i.company_id and c.id=i.customer_id
      left join private.cleanma_standalone_portal_visits v on v.company_id=i.company_id and v.customer_id=i.customer_id and v.id=i.visit_id
      where i.company_id=company order by i.reviewed_at nulls first,i.created_at desc,i.id limit 21 offset page_offset) x),'[]'::jsonb);
end;
$$;

create function public.cleanma_standalone_portal_interaction_photo(item uuid)
returns text language plpgsql stable security definer set search_path='' as $$
declare company uuid := private.cleanma_require_standalone_product('branded_client_portal');
begin
  return (select replace(encode(i.photo_jpeg,'base64'),chr(10),'') from private.cleanma_portal_interactions i
    where i.company_id=company and i.id=item);
end;
$$;

create function public.cleanma_standalone_portal_review_interaction(item uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare company uuid := private.cleanma_require_standalone_product('branded_client_portal');
begin
  update private.cleanma_portal_interactions i set reviewed_at=coalesce(i.reviewed_at,now())
    where i.company_id=company and i.id=item;
  return found;
end;
$$;

revoke all on function public.cleanma_standalone_portal_interaction_status(uuid),
  public.cleanma_standalone_portal_submit_interaction(uuid,uuid,text,uuid,text,integer,text),
  public.cleanma_standalone_portal_interaction_inbox(integer),
  public.cleanma_standalone_portal_interaction_photo(uuid),
  public.cleanma_standalone_portal_review_interaction(uuid) from public,anon,authenticated;

grant execute on function public.cleanma_standalone_portal_interaction_status(uuid),
  public.cleanma_standalone_portal_submit_interaction(uuid,uuid,text,uuid,text,integer,text) to anon,authenticated;
grant execute on function public.cleanma_standalone_portal_interaction_inbox(integer),
  public.cleanma_standalone_portal_interaction_photo(uuid),
  public.cleanma_standalone_portal_review_interaction(uuid) to authenticated;
