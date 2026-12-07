begin;

alter table public.productos_kiosco
  alter column catalogo_id drop not null,
  alter column stock type numeric(12,3) using stock::numeric,
  alter column stock_minimo type numeric(12,3) using stock_minimo::numeric,
  add column if not exists nombre text,
  add column if not exists marca text,
  add column if not exists unidad_medida text not null default 'unidad';

alter table public.productos_kiosco
  drop constraint if exists productos_kiosco_unidad_medida_check;
alter table public.productos_kiosco
  add constraint productos_kiosco_unidad_medida_check
  check (unidad_medida in ('unidad', 'kg', 'g', 'l', 'ml'));

alter table public.venta_items
  alter column cantidad type numeric(12,3) using cantidad::numeric;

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
  v_cantidad numeric(12,3);
  v_stock numeric(12,3);
  v_unidad text;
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
    v_cantidad := (v_item->>'quantity')::numeric;
    if v_cantidad is null or v_cantidad <= 0 then
      raise exception 'La cantidad de cada producto debe ser mayor a cero';
    end if;

    if v_producto_id is not null then
      select pk.stock, pk.precio_venta, pk.precio_costo, pk.unidad_medida,
        coalesce(nullif(trim(pk.nombre), ''), pc.nombre)
      into v_stock, v_precio, v_costo, v_unidad, v_nombre
      from public.productos_kiosco pk
      left join public.productos_catalogo pc on pc.id = pk.catalogo_id
      where pk.id = v_producto_id and pk.kiosco_id = p_kiosco_id
      for update of pk;

      if not found then
        raise exception 'El producto ya no está disponible en este kiosco';
      end if;
      if v_unidad = 'unidad' and v_cantidad <> trunc(v_cantidad) then
        raise exception 'La cantidad de % debe ser un número entero', v_nombre;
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

create or replace function public.productos_mas_vendidos(p_kiosco_id uuid)
returns table (producto_kiosco_id bigint, ventas_registradas integer)
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  select vi.producto_kiosco_id, count(*)::integer as ventas_registradas
  from public.venta_items as vi
  join public.ventas as v on v.id = vi.venta_id
  where v.kiosco_id = p_kiosco_id
    and vi.producto_kiosco_id is not null
  group by vi.producto_kiosco_id
  order by count(*) desc, sum(vi.cantidad) desc, vi.producto_kiosco_id
  limit 6;
$$;

revoke all on function public.productos_mas_vendidos(uuid) from public;
grant execute on function public.productos_mas_vendidos(uuid) to authenticated;

commit;
