-- Independent branch ops storage. No changes to Starter or to existing stock/incident workflows.
begin;
create table private.cleanma_branch_stock (
  company_id uuid not null, branch_id uuid not null, sku text not null, label text not null,
  quantity integer not null check(quantity between 0 and 1000000),
  primary key (company_id,branch_id,sku),
  foreign key(company_id,branch_id) references private.cleanma_branches(company_id,id) on delete cascade,
  check(sku ~ '^[A-Z0-9][A-Z0-9_.-]{0,39}$'), check(length(label) between 1 and 100)
);
create table private.cleanma_branch_stock_moves (
  company_id uuid not null references public.companies(id) on delete cascade, id uuid not null,
  from_branch uuid, to_branch uuid not null, sku text not null, label text not null,
  quantity integer not null check(quantity between 1 and 1000000),
  created_at timestamptz not null default clock_timestamp(),
  primary key(company_id,id), check(from_branch is distinct from to_branch),
  foreign key(company_id,from_branch) references private.cleanma_branches(company_id,id) on delete cascade,
  foreign key(company_id,to_branch) references private.cleanma_branches(company_id,id) on delete cascade
);
create index cleanma_branch_stock_moves_to on private.cleanma_branch_stock_moves(company_id,to_branch,created_at desc);
create index cleanma_branch_stock_moves_from on private.cleanma_branch_stock_moves(company_id,from_branch,created_at desc);
create table private.cleanma_branch_inspections (
  company_id uuid not null, branch_id uuid not null, id uuid not null default gen_random_uuid(),
  customer_id uuid not null, location text not null check(length(location) between 1 and 100),
  score integer not null check(score between 0 and 100),
  notes text not null check(length(notes) <= 2000),
  created_at timestamptz not null default clock_timestamp(),
  primary key(company_id,branch_id,id),
  foreign key(company_id,branch_id) references private.cleanma_branches(company_id,id) on delete cascade,
  foreign key(company_id,customer_id) references public.clients(company_id,id) on delete cascade
);
create index cleanma_branch_inspections_recency on private.cleanma_branch_inspections(company_id,branch_id,created_at desc);
create index cleanma_branch_inspections_customer on private.cleanma_branch_inspections(company_id,customer_id);
create table private.cleanma_branch_territories (
  company_id uuid not null, branch_id uuid not null, district text not null,
  primary key(company_id,district),
  check(district ~ '^(GIR|[A-PR-UWYZ][A-HK-Y]?[0-9][0-9A-Z]?)$'),
  foreign key(company_id,branch_id) references private.cleanma_branches(company_id,id) on delete cascade
);
create index cleanma_branch_territories_branch on private.cleanma_branch_territories(company_id,branch_id,district);

alter table private.cleanma_branch_stock enable row level security;
alter table private.cleanma_branch_stock_moves enable row level security;
alter table private.cleanma_branch_inspections enable row level security;
alter table private.cleanma_branch_territories enable row level security;
revoke all on private.cleanma_branch_stock,private.cleanma_branch_stock_moves,private.cleanma_branch_inspections,
  private.cleanma_branch_territories from public,anon,authenticated;

create function public.cleanma_branch_operations(branch uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare org uuid := private.cleanma_require_branch(branch,true);
begin
  return jsonb_build_object(
    'stock',coalesce((select jsonb_agg(jsonb_build_object('sku',s.sku,'label',s.label,'quantity',s.quantity) order by s.sku)
      from private.cleanma_branch_stock s where s.company_id=org and s.branch_id=branch),'[]'::jsonb),
    'movements',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id) from (
      select m.id,m.sku,m.quantity,m.created_at,a.name as source,b.name as destination,case when m.from_branch is null then 'received' when m.to_branch=branch then 'in' else 'out' end as direction
      from private.cleanma_branch_stock_moves m
      left join private.cleanma_branches a on a.company_id=m.company_id and a.id=m.from_branch
      join private.cleanma_branches b on b.company_id=m.company_id and b.id=m.to_branch
      where m.company_id=org and (m.from_branch=branch or m.to_branch=branch)
      order by m.created_at desc,m.id limit 30) x),'[]'::jsonb),
    'inspections',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id) from (
      select i.id,c.name as customer,i.location,i.score,i.notes,i.created_at from private.cleanma_branch_inspections i
      join public.clients c on c.company_id=i.company_id and c.id=i.customer_id
      where i.company_id=org and i.branch_id=branch order by i.created_at desc,i.id limit 40) x),'[]'::jsonb),
    'territories',coalesce((select jsonb_agg(t.district order by t.district) from private.cleanma_branch_territories t
      where t.company_id=org and t.branch_id=branch),'[]'::jsonb));
end $$;

create function public.cleanma_move_branch_stock(
  branch uuid, destination uuid, item_sku text, item_label text, units integer, request_id uuid
) returns void language plpgsql security definer set search_path='' as $$
declare org uuid := private.cleanma_require_branch(branch,true);
  sku_key text := upper(btrim(item_sku)); item_name text:= btrim(item_label);
  source_id uuid; target_id uuid:=coalesce(destination,branch);
  earlier private.cleanma_branch_stock_moves%rowtype;
begin
  if request_id is null or units is null or units not between 1 and 1000000 or
    sku_key is null or sku_key !~ '^[A-Z0-9][A-Z0-9_.-]{0,39}$' or destination=branch then
    raise exception 'Use a valid SKU, quantity and different destination.' using errcode='22023';
  end if;
  if destination is not null then
    if private.cleanma_require_branch(destination,true) is distinct from org then
      raise exception 'Stock can only move within your company.' using errcode='42501';
    end if;
    source_id:=branch;
  elsif item_name is null or length(item_name) not between 1 and 100 then
    raise exception 'Enter a stock item name.' using errcode='22023';
  end if;
  -- Serialises stock changes for the same SKU and prevents stock being spent twice.
  perform pg_advisory_xact_lock(hashtextextended(org::text||':'||sku_key,551226));
  select * into earlier from private.cleanma_branch_stock_moves m where m.company_id=org and m.id=request_id;
  if found then
    if earlier.from_branch is distinct from source_id or earlier.to_branch is distinct from target_id or
      earlier.sku is distinct from sku_key or earlier.quantity is distinct from units or
      (source_id is null and earlier.label is distinct from item_name) then
      raise exception 'This stock request was already used.' using errcode='22023';
    end if;
    return;
  end if;
  if source_id is not null then
    update private.cleanma_branch_stock s set quantity=s.quantity-units
      where s.company_id=org and s.branch_id=source_id and s.sku=sku_key and s.quantity>=units
      returning s.label into item_name;
    if not found then raise exception 'Not enough stock at the source branch.' using errcode='23514'; end if;
  end if;
  insert into private.cleanma_branch_stock as s(company_id,branch_id,sku,label,quantity) values(org,target_id,sku_key,item_name,units)
    on conflict(company_id,branch_id,sku) do update set quantity=s.quantity+excluded.quantity;
  insert into private.cleanma_branch_stock_moves(company_id,id,from_branch,to_branch,sku,label,quantity)
    values(org,request_id,source_id,target_id,sku_key,item_name,units);
end $$;

create function public.cleanma_record_branch_inspection(branch uuid, customer uuid, site_name text, result_score integer, findings text)
returns void language plpgsql security definer set search_path='' as $$
declare org uuid:=private.cleanma_require_branch(branch,true);
begin
  if site_name is null or length(btrim(site_name)) not between 1 and 100 or
    result_score is null or result_score not between 0 and 100 or length(coalesce(findings,''))>2000 then
    raise exception 'Enter a site, a score from 0 to 100, and notes up to 2,000 characters.' using errcode='22023';
  end if;
  perform 1 from private.cleanma_branch_customers a join public.clients c on c.company_id=a.company_id and c.id=a.customer_id
    where a.company_id=org and a.branch_id=branch and a.customer_id=customer and not c.is_archived for share of a,c;
  if not found then raise exception 'Choose a customer assigned to this branch.' using errcode='42501'; end if;
  insert into private.cleanma_branch_inspections(company_id,branch_id,customer_id,location,score,notes)
    values(org,branch,customer,btrim(site_name),result_score,btrim(coalesce(findings,'')));
end $$;

create function public.cleanma_set_branch_territory(branch uuid, postcode text, remove_district boolean)
returns text language plpgsql security definer set search_path='' as $$
declare org uuid := private.cleanma_require_branch(branch,true);
  compact text := regexp_replace(upper(btrim(postcode)),'[[:space:]]+','','g');
  district_key text;
begin
  if remove_district is null or compact is null or length(compact)>7 then
    raise exception 'Enter a UK postcode or its outward district, such as SW1A.' using errcode='22023'; end if;
  district_key := substring(compact from '^(GIR|[A-PR-UWYZ][A-HK-Y]?[0-9][0-9A-Z]?)(?:[0-9][ABD-HJLNP-UW-Z]{2})?$');
  if district_key is null then raise exception 'Enter a UK postcode or its outward district, such as SW1A.' using errcode='22023'; end if;
  if remove_district then
    delete from private.cleanma_branch_territories t where t.company_id=org and t.district=district_key and t.branch_id=branch;
  else
    insert into private.cleanma_branch_territories(company_id,branch_id,district) values(org,branch,district_key)
      on conflict(company_id,district) do nothing;
    if not found and not exists(select 1 from private.cleanma_branch_territories t where t.company_id=org and t.branch_id=branch and t.district=district_key) then
      raise exception 'That postcode district is already assigned to a different branch.' using errcode='23505';
    end if;
  end if;
  return district_key;
end $$;

revoke all on function public.cleanma_branch_operations(uuid),public.cleanma_move_branch_stock(uuid,uuid,text,text,integer,uuid),
  public.cleanma_record_branch_inspection(uuid,uuid,text,integer,text),public.cleanma_set_branch_territory(uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.cleanma_branch_operations(uuid),public.cleanma_move_branch_stock(uuid,uuid,text,text,integer,uuid),
  public.cleanma_record_branch_inspection(uuid,uuid,text,integer,text),public.cleanma_set_branch_territory(uuid,text,boolean) to authenticated;
commit;
