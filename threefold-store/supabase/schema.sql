-- RHYTHM ecommerce database
-- Run this entire file in Supabase Dashboard → SQL Editor → New query.
-- Safe additive migration for existing stores:

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  full_name text not null default '',
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  category text not null check (category in ('T-Shirts', 'Mobile Covers', 'Customize Gifts')),
  price numeric(10,2) not null check (price >= 0),
  compare_at_price numeric(10,2),
  image_url text,
  images jsonb not null default '[]'::jsonb,
  stock integer not null default 0 check (stock >= 0),
  sizes text[] not null default '{}',
  colors text[] not null default '{}',
  customizable boolean not null default false,
  is_active boolean not null default true,
  sort_order integer,
  created_at timestamptz not null default now()
);

alter table public.products add column if not exists images jsonb not null default '[]'::jsonb;
alter table public.products add column if not exists sort_order integer;
-- Initialize the display order once for rows that predate this feature.
with ranked as (select id, row_number() over (order by created_at asc, id asc) - 1 as position from public.products)
update public.products p set sort_order = ranked.position from ranked where p.id = ranked.id and p.sort_order is null;
alter table public.products alter column sort_order set default 0;
alter table public.products alter column sort_order set not null;
create index if not exists products_home_order_idx on public.products(is_active, sort_order);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  customer_name text not null,
  phone text not null,
  address text not null,
  city text not null,
  state text not null,
  pincode text not null,
  notes text,
  total_amount numeric(10,2) not null check (total_amount >= 0),
  status text not null default 'Pending' check (status in ('Pending', 'Confirmed', 'Processing', 'Packaged', 'Shipped', 'Delivered', 'Cancelled')),
  payment_method text not null default 'Cash on Delivery',
  created_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  unit_price numeric(10,2) not null check (unit_price >= 0),
  quantity integer not null check (quantity > 0),
  size text,
  color text,
  customization text
);

create index if not exists products_active_category_idx on public.products(is_active, category);
create index if not exists orders_user_created_idx on public.orders(user_id, created_at desc);
create index if not exists order_items_order_idx on public.order_items(order_id);

-- Create a customer profile automatically when a new account is registered.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do update
    set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- Security-definer helper avoids recursive RLS checks when policies inspect admin role.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

drop policy if exists "Users can read own profile or admins can read all" on public.profiles;
create policy "Users can read own profile or admins can read all"
on public.profiles for select to authenticated
using (id = (select auth.uid()) or public.is_admin());

drop policy if exists "Public can read active products and admins can read all" on public.products;
create policy "Public can read active products and admins can read all"
on public.products for select to anon, authenticated
using (is_active = true or public.is_admin());

drop policy if exists "Admins can insert products" on public.products;
create policy "Admins can insert products"
on public.products for insert to authenticated
with check (public.is_admin());

drop policy if exists "Admins can update products" on public.products;
create policy "Admins can update products"
on public.products for update to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admins can delete products" on public.products;
create policy "Admins can delete products"
on public.products for delete to authenticated
using (public.is_admin());

drop policy if exists "Customers can read their own orders and admins can read all" on public.orders;
create policy "Customers can read their own orders and admins can read all"
on public.orders for select to authenticated
using (user_id = (select auth.uid()) or public.is_admin());

drop policy if exists "Admins can update order status" on public.orders;
create policy "Admins can update order status"
on public.orders for update to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Customers can read items from their orders and admins can read all" on public.order_items;
create policy "Customers can read items from their orders and admins can read all"
on public.order_items for select to authenticated
using (
  exists (
    select 1 from public.orders o
    where o.id = order_items.order_id
      and (o.user_id = (select auth.uid()) or public.is_admin())
  )
);

-- Orders are created only through this transaction function. Product prices and stock
-- are read on the database, so a browser cannot submit a fake price or oversell stock.
create or replace function public.place_order(
  p_customer_name text,
  p_phone text,
  p_address text,
  p_city text,
  p_state text,
  p_pincode text,
  p_notes text,
  p_items jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_item jsonb;
  v_product public.products%rowtype;
  v_product_id uuid;
  v_quantity integer;
  v_total numeric(10,2) := 0;
  v_order_id uuid;
  v_size text;
  v_color text;
  v_customization text;
begin
  if v_user_id is null then
    raise exception 'Please sign in before placing an order.';
  end if;
  if nullif(trim(p_customer_name), '') is null
    or nullif(trim(p_phone), '') is null
    or nullif(trim(p_address), '') is null
    or nullif(trim(p_city), '') is null
    or nullif(trim(p_state), '') is null
    or nullif(trim(p_pincode), '') is null then
    raise exception 'Please complete all required delivery details.';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Your shopping bag is empty.';
  end if;
  if jsonb_array_length(p_items) > 30 then
    raise exception 'Too many different products in one order.';
  end if;

  -- First pass validates and locks each requested product while calculating the total.
  for v_item in select value from jsonb_array_elements(p_items) as items(value)
  loop
    v_product_id := (v_item ->> 'product_id')::uuid;
    v_quantity := (v_item ->> 'quantity')::integer;
    if v_quantity < 1 or v_quantity > 20 then
      raise exception 'Quantity must be between 1 and 20.';
    end if;
    select * into v_product
    from public.products
    where id = v_product_id and is_active = true
    for update;
    if not found then
      raise exception 'A product in your bag is no longer available.';
    end if;
    if v_product.stock < v_quantity then
      raise exception 'Not enough stock for product: %', v_product.name;
    end if;
    v_total := v_total + (v_product.price * v_quantity);
  end loop;

  insert into public.orders (
    user_id, customer_name, phone, address, city, state, pincode,
    notes, total_amount, status, payment_method
  ) values (
    v_user_id, trim(p_customer_name), trim(p_phone), trim(p_address),
    trim(p_city), trim(p_state), trim(p_pincode), nullif(trim(coalesce(p_notes, '')), ''),
    v_total, 'Pending', 'Cash on Delivery'
  ) returning id into v_order_id;

  -- Second pass writes the order snapshot and decreases available stock.
  for v_item in select value from jsonb_array_elements(p_items) as items(value)
  loop
    v_product_id := (v_item ->> 'product_id')::uuid;
    v_quantity := (v_item ->> 'quantity')::integer;
    select * into v_product from public.products where id = v_product_id;
    v_size := nullif(trim(coalesce(v_item ->> 'size', '')), '');
    v_color := nullif(trim(coalesce(v_item ->> 'color', '')), '');
    v_customization := nullif(trim(coalesce(v_item ->> 'customization', '')), '');

    insert into public.order_items (
      order_id, product_id, product_name, unit_price, quantity,
      size, color, customization
    ) values (
      v_order_id, v_product.id, v_product.name, v_product.price, v_quantity,
      v_size, v_color, v_customization
    );

    update public.products
    set stock = stock - v_quantity
    where id = v_product.id;
  end loop;

  return v_order_id;
end;
$$;

revoke all on function public.place_order(text, text, text, text, text, text, text, jsonb) from public;
grant execute on function public.place_order(text, text, text, text, text, text, text, jsonb) to authenticated;

-- Minimal table privileges; row-level policies above decide which rows/actions are allowed.
grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
grant select on public.profiles to authenticated;
grant select, update on public.orders to authenticated;
grant select on public.order_items to authenticated;

-- Public read access for product photos; only admins may upload new photos.
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do update set public = true;

drop policy if exists "Anyone can view product images" on storage.objects;
create policy "Anyone can view product images"
on storage.objects for select
using (bucket_id = 'product-images');

drop policy if exists "Admins can upload product images" on storage.objects;
create policy "Admins can upload product images"
on storage.objects for insert to authenticated
with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "Admins can update product images" on storage.objects;
create policy "Admins can update product images"
on storage.objects for update to authenticated
using (bucket_id = 'product-images' and public.is_admin())
with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "Admins can delete product images" on storage.objects;
create policy "Admins can delete product images"
on storage.objects for delete to authenticated
using (bucket_id = 'product-images' and public.is_admin());

-- IMPORTANT: After creating your own account and confirming its email, run this command
-- with the email address you registered. Never make the admin role available in sign-up UI.
-- update public.profiles set role = 'admin' where email = 'YOUR-LOGIN-EMAIL@example.com';


-- Enable Supabase Realtime for new-order alerts in the admin dashboard.
do $$
begin
  alter publication supabase_realtime add table public.orders;
exception
  when duplicate_object then null;
end $$;
