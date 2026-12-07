-- Compartido por todos los kioscos
create table marcas (
  id bigint generated always as identity primary key,
  nombre text unique not null
);
create table productos_catalogo (
  id bigint generated always as identity primary key,
  codigo_barras text unique not null,   -- siempre TEXT
  nombre text not null,
  marca_id bigint references marcas(id),
  presentacion text
);

-- Por kiosco
create table kioscos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  owner_id uuid not null default auth.uid() references auth.users(id)
);
create table productos_kiosco (
  id bigint generated always as identity primary key,
  kiosco_id uuid not null references kioscos(id) on delete cascade,
  catalogo_id bigint references productos_catalogo(id),
  nombre text,
  marca text,
  unidad_medida text not null default 'unidad'
    check (unidad_medida in ('unidad', 'kg', 'g', 'l', 'ml')),
  stock numeric(12,3) not null default 0,
  stock_minimo numeric(12,3) not null default 5,
  precio_costo numeric(12,2) not null,
  precio_venta numeric(12,2) not null,
  unique (kiosco_id, catalogo_id)
);
create table ventas (
  id bigint generated always as identity primary key,
  kiosco_id uuid not null references kioscos(id) on delete cascade,
  fecha timestamptz not null default now(),
  total numeric(12,2) not null
);
create table venta_items (
  id bigint generated always as identity primary key,
  venta_id bigint not null references ventas(id) on delete cascade,
  producto_kiosco_id bigint references productos_kiosco(id),
  cantidad numeric(12,3) not null,
  precio_venta_unitario numeric(12,2) not null,  -- precio del momento
  precio_costo_unitario numeric(12,2) not null   -- costo del momento
);

-- Seguridad (RLS)
alter table marcas enable row level security;
alter table productos_catalogo enable row level security;
alter table kioscos enable row level security;
alter table productos_kiosco enable row level security;
alter table ventas enable row level security;
alter table venta_items enable row level security;

create policy "catalogo: leer" on productos_catalogo for select to authenticated using (true);
create policy "catalogo: agregar" on productos_catalogo for insert to authenticated with check (true);
create policy "catalogo: completar marca" on productos_catalogo for update to authenticated
  using (marca_id is null) with check (marca_id is not null);
create policy "marcas: leer" on marcas for select to authenticated using (true);
create policy "marcas: agregar" on marcas for insert to authenticated with check (true);

create policy "kiosco propio" on kioscos for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "productos propios" on productos_kiosco for all to authenticated
  using (kiosco_id in (select id from kioscos where owner_id = auth.uid()))
  with check (kiosco_id in (select id from kioscos where owner_id = auth.uid()));
create policy "ventas propias" on ventas for all to authenticated
  using (kiosco_id in (select id from kioscos where owner_id = auth.uid()))
  with check (kiosco_id in (select id from kioscos where owner_id = auth.uid()));
create policy "items propios" on venta_items for all to authenticated
  using (venta_id in (select id from ventas where kiosco_id in
        (select id from kioscos where owner_id = auth.uid())))
  with check (venta_id in (select id from ventas where kiosco_id in
        (select id from kioscos where owner_id = auth.uid())));
