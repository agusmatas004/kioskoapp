begin;

alter table public.productos_kiosco
  add column if not exists categoria text not null default '',
  add column if not exists fecha_vencimiento date;

create table if not exists public.clientes (
  id bigint generated always as identity primary key,
  kiosco_id uuid not null references public.kioscos(id) on delete cascade,
  nombre text not null,
  telefono text not null default '',
  creado_en timestamptz not null default now()
);

create index if not exists clientes_kiosco_nombre_idx
  on public.clientes (kiosco_id, nombre);

create table if not exists public.turnos_caja (
  id uuid primary key default gen_random_uuid(),
  kiosco_id uuid not null references public.kioscos(id) on delete cascade,
  abierto_en timestamptz not null default now(),
  cerrado_en timestamptz,
  efectivo_inicial numeric(12,2) not null check (efectivo_inicial >= 0),
  efectivo_real numeric(12,2) check (efectivo_real >= 0),
  efectivo_esperado numeric(12,2),
  estado text not null default 'open' check (estado in ('open', 'closed'))
);

create unique index if not exists un_turno_caja_abierto_por_kiosco
  on public.turnos_caja (kiosco_id)
  where estado = 'open';

create table if not exists public.retiros_caja (
  id bigint generated always as identity primary key,
  turno_caja_id uuid not null references public.turnos_caja(id) on delete cascade,
  monto numeric(12,2) not null check (monto > 0),
  motivo text not null,
  creado_en timestamptz not null default now()
);

alter table public.ventas
  add column if not exists medio_pago text not null default 'efectivo',
  add column if not exists turno_caja_id uuid references public.turnos_caja(id),
  add column if not exists cliente_id bigint references public.clientes(id);

alter table public.ventas
  drop constraint if exists ventas_medio_pago_check;
alter table public.ventas
  add constraint ventas_medio_pago_check
  check (medio_pago in ('efectivo', 'digital', 'fiado'));
alter table public.ventas
  drop constraint if exists ventas_cliente_fiado_check;
alter table public.ventas
  add constraint ventas_cliente_fiado_check
  check ((medio_pago = 'fiado' and cliente_id is not null)
      or (medio_pago <> 'fiado' and cliente_id is null));

alter table public.venta_items
  alter column producto_kiosco_id drop not null,
  add column if not exists nombre_producto text;

update public.venta_items vi
set nombre_producto = pc.nombre
from public.productos_kiosco pk
join public.productos_catalogo pc on pc.id = pk.catalogo_id
where vi.producto_kiosco_id = pk.id
  and vi.nombre_producto is null;

alter table public.venta_items
  alter column nombre_producto set not null;

create table if not exists public.movimientos_cuenta (
  id bigint generated always as identity primary key,
  cliente_id bigint not null references public.clientes(id) on delete cascade,
  venta_id bigint references public.ventas(id),
  turno_caja_id uuid references public.turnos_caja(id),
  tipo text not null check (tipo in ('cargo', 'pago')),
  medio_pago text check (medio_pago in ('efectivo', 'digital')),
  monto numeric(12,2) not null check (monto > 0),
  creado_en timestamptz not null default now(),
  check ((tipo = 'cargo' and venta_id is not null and medio_pago is null)
      or (tipo = 'pago' and venta_id is null and medio_pago is not null))
);

create index if not exists ventas_kiosco_turno_fecha_idx
  on public.ventas (kiosco_id, turno_caja_id, fecha);
create index if not exists movimientos_cuenta_cliente_fecha_idx
  on public.movimientos_cuenta (cliente_id, creado_en);
create index if not exists retiros_caja_turno_idx
  on public.retiros_caja (turno_caja_id, creado_en);

alter table public.clientes enable row level security;
alter table public.turnos_caja enable row level security;
alter table public.retiros_caja enable row level security;
alter table public.movimientos_cuenta enable row level security;

drop policy if exists "clientes del kiosco propio" on public.clientes;
create policy "clientes del kiosco propio" on public.clientes
  for all to authenticated
  using (kiosco_id in (
    select id from public.kioscos where owner_id = auth.uid()
  ))
  with check (kiosco_id in (
    select id from public.kioscos where owner_id = auth.uid()
  ));

drop policy if exists "turnos del kiosco propio" on public.turnos_caja;
create policy "turnos del kiosco propio" on public.turnos_caja
  for all to authenticated
  using (kiosco_id in (
    select id from public.kioscos where owner_id = auth.uid()
  ))
  with check (kiosco_id in (
    select id from public.kioscos where owner_id = auth.uid()
  ));

drop policy if exists "retiros del kiosco propio" on public.retiros_caja;
create policy "retiros del kiosco propio" on public.retiros_caja
  for all to authenticated
  using (turno_caja_id in (
    select tc.id from public.turnos_caja tc
    join public.kioscos k on k.id = tc.kiosco_id
    where k.owner_id = auth.uid()
  ))
  with check (turno_caja_id in (
    select tc.id from public.turnos_caja tc
    join public.kioscos k on k.id = tc.kiosco_id
    where k.owner_id = auth.uid()
  ));

drop policy if exists "movimientos de clientes propios" on public.movimientos_cuenta;
create policy "movimientos de clientes propios" on public.movimientos_cuenta
  for all to authenticated
  using (cliente_id in (
    select c.id from public.clientes c
    join public.kioscos k on k.id = c.kiosco_id
    where k.owner_id = auth.uid()
  ))
  with check (cliente_id in (
    select c.id from public.clientes c
    join public.kioscos k on k.id = c.kiosco_id
    where k.owner_id = auth.uid()
  ));

create or replace function public.registrar_venta_pos(
  p_kiosco_id uuid,
  p_items jsonb,
  p_medio_pago text,
  p_cliente_id bigint default null,
  p_turno_caja_id uuid default null
)
returns table (venta_id bigint, total numeric, ganancia numeric)
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_turno_id uuid;
  v_venta_id bigint;
  v_item jsonb;
  v_producto_id bigint;
  v_cantidad integer;
  v_stock integer;
  v_nombre text;
  v_precio numeric(12,2);
  v_costo numeric(12,2);
  v_total numeric(12,2) := 0;
  v_ganancia numeric(12,2) := 0;
begin
  if p_medio_pago not in ('efectivo', 'digital', 'fiado') then
    raise exception 'Medio de pago inválido';
  end if;
  if p_medio_pago = 'fiado' and p_cliente_id is null then
    raise exception 'Elegí un cliente para registrar un fiado';
  end if;
  if p_medio_pago <> 'fiado' and p_cliente_id is not null then
    raise exception 'El cliente solo se asigna a ventas fiadas';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'El carrito está vacío';
  end if;

  if p_turno_caja_id is null then
    select id into v_turno_id
    from public.turnos_caja
    where kiosco_id = p_kiosco_id and estado = 'open'
    order by abierto_en desc
    limit 1
    for update;
  else
    select id into v_turno_id
    from public.turnos_caja
    where id = p_turno_caja_id
      and kiosco_id = p_kiosco_id
      and estado = 'open'
    for update;
  end if;
  if v_turno_id is null then
    raise exception 'Abrí la caja antes de registrar una venta';
  end if;

  if p_cliente_id is not null and not exists (
    select 1 from public.clientes
    where id = p_cliente_id and kiosco_id = p_kiosco_id
  ) then
    raise exception 'El cliente no pertenece a este kiosco';
  end if;

  insert into public.ventas (
    kiosco_id, total, medio_pago, cliente_id, turno_caja_id
  ) values (
    p_kiosco_id, 0, p_medio_pago, p_cliente_id, v_turno_id
  ) returning id into v_venta_id;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_producto_id := nullif(v_item->>'productId', '')::bigint;
    v_cantidad := (v_item->>'quantity')::integer;
    if v_cantidad is null or v_cantidad < 1 then
      raise exception 'La cantidad de cada producto debe ser mayor a cero';
    end if;

    if v_producto_id is not null then
      select pk.stock, pk.precio_venta, pk.precio_costo, pc.nombre
      into v_stock, v_precio, v_costo, v_nombre
      from public.productos_kiosco pk
      join public.productos_catalogo pc on pc.id = pk.catalogo_id
      where pk.id = v_producto_id and pk.kiosco_id = p_kiosco_id
      for update of pk;

      if not found then
        raise exception 'El producto ya no está disponible en este kiosco';
      end if;
      if v_stock < v_cantidad then
        raise exception 'Stock insuficiente para %', v_nombre;
      end if;

      update public.productos_kiosco
      set stock = stock - v_cantidad
      where id = v_producto_id;
    else
      v_nombre := nullif(trim(v_item->>'name'), '');
      v_precio := (v_item->>'unitPrice')::numeric;
      v_costo := coalesce(nullif(v_item->>'costPrice', '')::numeric, 0);
      if v_nombre is null or v_precio is null or v_precio < 0 or v_costo < 0 then
        raise exception 'El artículo rápido tiene datos inválidos';
      end if;
    end if;

    insert into public.venta_items (
      venta_id, producto_kiosco_id, nombre_producto, cantidad,
      precio_venta_unitario, precio_costo_unitario
    ) values (
      v_venta_id, v_producto_id, v_nombre, v_cantidad, v_precio, v_costo
    );
    v_total := v_total + v_precio * v_cantidad;
    v_ganancia := v_ganancia + (v_precio - v_costo) * v_cantidad;
  end loop;

  update public.ventas set total = v_total where id = v_venta_id;
  if p_medio_pago = 'fiado' then
    insert into public.movimientos_cuenta (
      cliente_id, venta_id, tipo, monto
    ) values (
      p_cliente_id, v_venta_id, 'cargo', v_total
    );
  end if;

  return query select v_venta_id, v_total, v_ganancia;
end;
$$;

create or replace function public.registrar_pago_cuenta(
  p_cliente_id bigint,
  p_monto numeric,
  p_medio_pago text,
  p_turno_caja_id uuid default null
)
returns numeric
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_kiosco_id uuid;
  v_turno_id uuid;
  v_saldo numeric(12,2);
begin
  if p_monto is null or p_monto <= 0 then
    raise exception 'El monto debe ser mayor a cero';
  end if;
  if p_medio_pago not in ('efectivo', 'digital') then
    raise exception 'Medio de pago inválido';
  end if;

  select kiosco_id into v_kiosco_id
  from public.clientes where id = p_cliente_id for update;
  if v_kiosco_id is null then
    raise exception 'No se encontró el cliente';
  end if;

  select coalesce(sum(case when tipo = 'cargo' then monto else -monto end), 0)
  into v_saldo
  from public.movimientos_cuenta
  where cliente_id = p_cliente_id;
  if p_monto > v_saldo then
    raise exception 'El pago supera el saldo pendiente';
  end if;

  if p_turno_caja_id is null then
    select id into v_turno_id
    from public.turnos_caja
    where kiosco_id = v_kiosco_id and estado = 'open'
    order by abierto_en desc
    limit 1
    for update;
  else
    select id into v_turno_id
    from public.turnos_caja
    where id = p_turno_caja_id
      and kiosco_id = v_kiosco_id
      and estado = 'open'
    for update;
  end if;
  if v_turno_id is null then
    raise exception 'Abrí la caja antes de registrar un pago';
  end if;

  insert into public.movimientos_cuenta (
    cliente_id, turno_caja_id, tipo, medio_pago, monto
  ) values (
    p_cliente_id, v_turno_id, 'pago', p_medio_pago, p_monto
  );
  return v_saldo - p_monto;
end;
$$;

create or replace function public.cerrar_turno_caja(
  p_turno_caja_id uuid,
  p_efectivo_real numeric
)
returns table (efectivo_esperado numeric, diferencia numeric)
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_turno public.turnos_caja%rowtype;
  v_ventas_efectivo numeric(12,2);
  v_pagos_efectivo numeric(12,2);
  v_retiros numeric(12,2);
  v_esperado numeric(12,2);
begin
  if p_efectivo_real is null or p_efectivo_real < 0 then
    raise exception 'El efectivo contado no puede ser negativo';
  end if;

  select * into v_turno
  from public.turnos_caja
  where id = p_turno_caja_id and estado = 'open'
  for update;
  if not found then
    raise exception 'El turno ya está cerrado o no existe';
  end if;

  select coalesce(sum(total), 0) into v_ventas_efectivo
  from public.ventas
  where turno_caja_id = p_turno_caja_id and medio_pago = 'efectivo';
  select coalesce(sum(monto), 0) into v_pagos_efectivo
  from public.movimientos_cuenta
  where turno_caja_id = p_turno_caja_id
    and tipo = 'pago' and medio_pago = 'efectivo';
  select coalesce(sum(monto), 0) into v_retiros
  from public.retiros_caja
  where turno_caja_id = p_turno_caja_id;

  v_esperado := v_turno.efectivo_inicial
    + v_ventas_efectivo + v_pagos_efectivo - v_retiros;

  update public.turnos_caja
  set estado = 'closed',
      cerrado_en = now(),
      efectivo_real = p_efectivo_real,
      efectivo_esperado = v_esperado
  where id = p_turno_caja_id;

  return query select v_esperado, p_efectivo_real - v_esperado;
end;
$$;

revoke all on function public.registrar_venta_pos(uuid, jsonb, text, bigint, uuid) from public;
revoke all on function public.registrar_pago_cuenta(bigint, numeric, text, uuid) from public;
revoke all on function public.cerrar_turno_caja(uuid, numeric) from public;
grant execute on function public.registrar_venta_pos(uuid, jsonb, text, bigint, uuid) to authenticated;
grant execute on function public.registrar_pago_cuenta(bigint, numeric, text, uuid) to authenticated;
grant execute on function public.cerrar_turno_caja(uuid, numeric) to authenticated;

commit;
