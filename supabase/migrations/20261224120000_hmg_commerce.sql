-- Only anonymous product IDs, prices in groszy and option codes in consented events.
set local lock_timeout = '3s';
alter table public.hmg_catalog_events
  add column campaign text check (char_length(campaign) <= 64),
  add column order_items jsonb check (order_items is null or
    (event_type='telegram_click' and destination in ('telegram_order','telegram_cart_order','telegram_reserve')
     and jsonb_typeof(order_items)='array' and jsonb_array_length(order_items) between 1 and 100
     and octet_length(order_items::text) <= 24000));

-- Keep edited orders and costs outside the public product and event data.
create table public.hmg_catalog_sales (
  code text primary key check (code ~ '^HM[A-F0-9]{12}$'),
  revision integer not null default 1 check (revision>0),
  entry jsonb not null check (jsonb_typeof(entry)='object' and entry ? 'code' and entry->>'code'=code
      and octet_length(entry::text)<=65536)
);
alter table public.hmg_catalog_sales enable row level security;
revoke all on public.hmg_catalog_sales from public,anon,authenticated;
grant select,insert,update on public.hmg_catalog_sales to authenticated;
create policy sales_owner_read on public.hmg_catalog_sales for select to authenticated
  using ((select public.hmg_catalog_is_owner()));
create policy sales_owner_create on public.hmg_catalog_sales for insert to authenticated
  with check ((select public.hmg_catalog_is_owner()));
create policy sales_owner_change on public.hmg_catalog_sales for update to authenticated
  using ((select public.hmg_catalog_is_owner())) with check ((select public.hmg_catalog_is_owner()));
grant insert (campaign,order_items) on public.hmg_catalog_events to anon,authenticated;
grant select (campaign,order_items) on public.hmg_catalog_events to authenticated;
