-- Run once in the Supabase SQL Editor. Create the admin Auth user separately.
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.store_orders (
  order_id text primary key,
  tracking_token_hash text not null check (tracking_token_hash ~ '^[0-9a-f]{64}$'),
  status text not null default 'جديد'
    check (status in ('جديد', 'تم تأكيد الطلب', 'جاري تجهيز الطلب', 'الطلب في الشحن', 'تم التسليم', 'ملغي')),
  customer jsonb not null check (jsonb_typeof(customer) = 'object'),
  payment jsonb not null check (jsonb_typeof(payment) = 'object'),
  items jsonb not null check (jsonb_typeof(items) = 'array'),
  shipping_fee numeric not null check (shipping_fee >= 0),
  total numeric not null check (total >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.store_orders enable row level security;

create or replace function public.is_store_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'email' = 'amrelhada154@gmail.com', false);
$$;

grant execute on function public.is_store_admin() to authenticated;

drop policy if exists "Customers can create orders" on public.store_orders;
create policy "Customers can create orders"
on public.store_orders for insert to anon, authenticated
with check (
  status = 'جديد'
  and tracking_token_hash ~ '^[0-9a-f]{64}$'
  and jsonb_typeof(customer) = 'object'
  and jsonb_typeof(payment) = 'object'
  and jsonb_typeof(items) = 'array'
  and shipping_fee >= 0
  and total >= 0
);

drop policy if exists "Store admin can read orders" on public.store_orders;
create policy "Store admin can read orders"
on public.store_orders for select to authenticated
using (public.is_store_admin());

drop policy if exists "Store admin can update orders" on public.store_orders;
create policy "Store admin can update orders"
on public.store_orders for update to authenticated
using (public.is_store_admin())
with check (public.is_store_admin());

create or replace function public.track_store_order(p_order_id text, p_tracking_token text)
returns table (
  order_id text,
  status text,
  created_at timestamptz,
  updated_at timestamptz,
  items jsonb,
  shipping_fee numeric,
  total numeric,
  can_cancel boolean
)
language sql
security definer
set search_path = ''
as $$
  select
    o.order_id,
    o.status,
    o.created_at,
    o.updated_at,
    o.items,
    o.shipping_fee,
    o.total,
    o.status in ('جديد', 'تم تأكيد الطلب', 'جاري تجهيز الطلب')
  from public.store_orders o
  where o.order_id = p_order_id
    and o.tracking_token_hash = pg_catalog.encode(
      extensions.digest(pg_catalog.convert_to(p_tracking_token, 'UTF8'), 'sha256'),
      'hex'
    );
$$;

create or replace function public.cancel_store_order(p_order_id text, p_tracking_token text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with cancelled as (
    update public.store_orders o
    set status = 'ملغي', updated_at = pg_catalog.now()
    where o.order_id = p_order_id
      and o.tracking_token_hash = pg_catalog.encode(
        extensions.digest(pg_catalog.convert_to(p_tracking_token, 'UTF8'), 'sha256'),
        'hex'
      )
      and o.status in ('جديد', 'تم تأكيد الطلب', 'جاري تجهيز الطلب')
    returning 1
  )
  select exists (select 1 from cancelled);
$$;

revoke all on function public.track_store_order(text, text) from public;
revoke all on function public.cancel_store_order(text, text) from public;
grant execute on function public.track_store_order(text, text) to anon, authenticated;
grant execute on function public.cancel_store_order(text, text) to anon, authenticated;

grant insert on public.store_orders to anon, authenticated;
grant select, update on public.store_orders to authenticated;
