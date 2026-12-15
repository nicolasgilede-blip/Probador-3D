-- Borradores privados por defecto. El propietario comparte el catálogo al publicarlo.
begin;
create table public.tryon_shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{0,39}$' and slug <> 'demo'),
  name text not null check (length(trim(name)) between 1 and 60),
  whatsapp text not null check (whatsapp ~ '^[1-9][0-9]{7,14}$'),
  published boolean not null default false
);
create index tryon_owner_idx on public.tryon_shops(owner_id);

create table public.tryon_garments (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.tryon_shops(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 60),
  price integer not null default 0 check (price >= 0),
  product_url text check (product_url ~ '^https://[^[:space:]]+$'),
  -- Referencia al recorte de la prenda. No se guardan fotos del comprador.
  image_key text generated always as (shop_id::text || '/' || id::text || '.png') stored,
  anchors jsonb check (jsonb_typeof(anchors) = 'object'),
  published boolean not null default false,
  unique (shop_id, id)
);

create table public.tryon_events (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.tryon_shops(id) on delete cascade,
  garment_id uuid,
  kind text not null check (kind in ('view','start','fit','try','photo','perf','buy','whatsapp','share')),
  created_at timestamptz not null default now(),
  foreign key (shop_id, garment_id) references public.tryon_garments(shop_id, id)
    on delete set null (garment_id)
);
create index tryon_events_date_idx on public.tryon_events(shop_id, created_at desc);
create index tryon_events_item_idx on public.tryon_events(shop_id, garment_id);

alter table public.tryon_shops enable row level security;
alter table public.tryon_garments enable row level security;
alter table public.tryon_events enable row level security;
revoke all on public.tryon_shops, public.tryon_garments, public.tryon_events from public, anon, authenticated;
grant select, insert, update, delete on public.tryon_shops, public.tryon_garments to authenticated;
grant select on public.tryon_events to authenticated;
-- La recepción y validación de eventos corresponderá al servidor.
grant insert on public.tryon_events to service_role;

create policy tryon_owner on public.tryon_shops for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy tryon_items_owner on public.tryon_garments for all to authenticated
  using (shop_id in (select id from public.tryon_shops where owner_id = (select auth.uid())))
  with check (shop_id in (select id from public.tryon_shops where owner_id = (select auth.uid())));
create policy tryon_events_owner on public.tryon_events for select to authenticated
  using (shop_id in (select id from public.tryon_shops where owner_id = (select auth.uid())));

-- La consulta pública por slug expone exclusivamente datos comerciales publicados.
create function public.tryon_catalog(p_slug text)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'name', s.name, 'slug', s.slug, 'whatsapp', s.whatsapp,
    'garments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', g.id, 'name', g.name, 'price', g.price, 'link', g.product_url,
        'imageKey', g.image_key, 'anchors', g.anchors
      ) order by g.name, g.id)
      from public.tryon_garments g where g.shop_id = s.id and g.published
    ), '[]'::jsonb)
  )
  from public.tryon_shops s where s.slug = p_slug and s.published
$$;
revoke all on function public.tryon_catalog(text) from public;
grant execute on function public.tryon_catalog(text) to anon, authenticated;
commit;
