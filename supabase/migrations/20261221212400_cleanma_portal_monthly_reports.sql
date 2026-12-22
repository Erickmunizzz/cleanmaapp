-- Standalone customer report. This is deliberately independent of the generic portal
-- and exposes no operational jobs, invoices, contact or personnel information.
create function public.cleanma_standalone_portal_monthly_report(access_token uuid, report_month date)
returns jsonb language sql stable security definer set search_path = '' as $$
  with authorised as (
    select l.company_id, l.client_id, c.name,
      report_month::timestamp at time zone 'Europe/London' as from_at,
      (report_month + interval '1 month')::timestamp at time zone 'Europe/London' as to_at
    from public.client_portal_links l
    join private.cleanma_standalone_portal_links p on p.link_id=l.id
    join public.clients c on c.company_id=l.company_id and c.id=l.client_id
    where l.token=access_token and l.revoked_at is null and l.expires_at>now()
      and not c.is_archived
      and private.cleanma_standalone_product_quantity(l.company_id,'branded_client_portal')>0
      and extract(day from report_month)=1
      and report_month >= (date_trunc('month', now() at time zone 'Europe/London') - interval '24 months')::date
      and report_month <= date_trunc('month', now() at time zone 'Europe/London')::date
  ), visits as (
    select v.id, v.title, v.scheduled_date, v.status
    from authorised a
    join private.cleanma_standalone_portal_visits v on v.company_id=a.company_id and v.customer_id=a.client_id
    where v.scheduled_date>=a.from_at and v.scheduled_date<a.to_at
    order by v.scheduled_date, v.id
    limit 501
  )
  select jsonb_build_object(
    'customer', a.name,
    'month', to_char(report_month,'YYYY-MM'),
    'over_limit', (select count(*)>500 from visits),
    'visits', case when (select count(*)>500 from visits) then '[]'::jsonb else coalesce(
      (select jsonb_agg(jsonb_build_object('title',title,'scheduled_date',scheduled_date,'status',status)
        order by scheduled_date,id) from visits), '[]'::jsonb) end
  ) from authorised a;
$$;
revoke all on function public.cleanma_standalone_portal_monthly_report(uuid,date) from public,anon,authenticated;
grant execute on function public.cleanma_standalone_portal_monthly_report(uuid,date) to anon,authenticated;
