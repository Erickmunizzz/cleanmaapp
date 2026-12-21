-- Branding is deliberately separate from company settings: only these public-facing
-- fields will ever be projected through a valid client-portal access token.
create function private.is_portal_logo_png(value text) returns boolean
language plpgsql immutable strict set search_path = '' as $$
declare
  prefix constant text := 'data:image/png;base64,';
  raw bytea;
begin
  if length(value) > 120022
    or value !~ '^data:image/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+={0,2}$'
    or (length(value) - length(prefix)) % 4 <> 0 then
    return false;
  end if;
  raw := decode(substring(value from length(prefix) + 1), 'base64');
  if octet_length(raw) < 33
    or substring(raw from 1 for 16) <> decode('89504e470d0a1a0a0000000d49484452', 'hex') then
    return false;
  end if;
  -- Limit the advertised image dimensions to no more than 256 × 256.
  return get_byte(raw,16)=0 and get_byte(raw,17)=0
     and get_byte(raw,18)*256 + get_byte(raw,19) between 1 and 256
     and get_byte(raw,20)=0 and get_byte(raw,21)=0
     and get_byte(raw,22)*256 + get_byte(raw,23) between 1 and 256;
exception when data_exception then
  return false;
end;
$$;
revoke all on function private.is_portal_logo_png(text) from public;
grant execute on function private.is_portal_logo_png(text) to authenticated;

create table public.client_portal_branding (
  company_id uuid primary key references public.companies(id) on delete cascade,
  logo_data text check (logo_data is null or private.is_portal_logo_png(logo_data)),
  primary_color text not null check (primary_color ~ '^#[0-9a-fA-F]{6}$'),
  accent_color text not null check (accent_color ~ '^#[0-9a-fA-F]{6}$')
);
alter table public.client_portal_branding enable row level security;
revoke all on table public.client_portal_branding from public, anon, authenticated;
grant select, insert, update, delete on table public.client_portal_branding to authenticated;
create policy entitled_owner_branding on public.client_portal_branding
  for all to authenticated
  using (
    private.is_company_owner(company_id)
    and public.company_has_addon(company_id, 'branded_client_portal')
  )
  with check (
    private.is_company_owner(company_id)
    and public.company_has_addon(company_id, 'branded_client_portal')
  );

-- Preserve the existing token and company/customer verification. Anonymous
-- callers cannot select branding settings directly and see them only for the
-- company selected by a live token with an active add-on.
create or replace function public.read_client_portal(access_token uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'customer', c.name,
    'jobs', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', j.id, 'title', j.title,
        'scheduled_date', j.scheduled_date, 'status', j.status
      ) order by j.scheduled_date desc)
      from public.jobs j where j.company_id = l.company_id and j.client_id = l.client_id
    ), '[]'::jsonb),
    'branding', case when b.company_id is not null
      and private.company_addon_quantity_unchecked(l.company_id, 'branded_client_portal') > 0
      then jsonb_build_object('logo_data', b.logo_data, 'primary_color', b.primary_color, 'accent_color', b.accent_color)
      else null end
  )
  from public.client_portal_links l
  join public.clients c on c.company_id = l.company_id and c.id = l.client_id
  left join public.client_portal_branding b on b.company_id = l.company_id
  where l.token = access_token and l.revoked_at is null and l.expires_at > now();
$$;
revoke all on function public.read_client_portal(uuid) from public;
grant execute on function public.read_client_portal(uuid) to anon, authenticated;
