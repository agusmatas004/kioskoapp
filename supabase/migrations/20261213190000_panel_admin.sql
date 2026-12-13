begin;

-- ---------------------------------------------------------------------------
-- 1. Un solo kiosco por cuenta
-- ---------------------------------------------------------------------------
-- Algunas cuentas quedaron con kioscos duplicados. Se conserva, por dueño, el
-- kiosco con más datos y se borran solo los duplicados totalmente vacíos.
-- Si quedara algún duplicado con datos, el índice único de abajo falla y toda
-- la migración se cancela sin cambiar nada.
with clasificados as (
  select
    k.id,
    row_number() over (
      partition by k.owner_id
      order by
        (
          (select count(*) from public.productos_kiosco p where p.kiosco_id = k.id)
          + (select count(*) from public.ventas v where v.kiosco_id = k.id)
          + (select count(*) from public.clientes c where c.kiosco_id = k.id)
          + (select count(*) from public.turnos_caja t where t.kiosco_id = k.id)
        ) desc,
        (k.mp_preapproval_id is not null) desc,
        k.id
    ) as orden
  from public.kioscos k
)
delete from public.kioscos k
using clasificados c
where k.id = c.id
  and c.orden > 1
  and not exists (select 1 from public.productos_kiosco p where p.kiosco_id = k.id)
  and not exists (select 1 from public.ventas v where v.kiosco_id = k.id)
  and not exists (select 1 from public.clientes cl where cl.kiosco_id = k.id)
  and not exists (select 1 from public.turnos_caja t where t.kiosco_id = k.id)
  and not exists (
    select 1 from public.mp_subscription_payments mp where mp.kiosco_id = k.id
  );

create unique index if not exists kioscos_un_kiosco_por_dueno
  on public.kioscos (owner_id);

-- ---------------------------------------------------------------------------
-- 2. Administradores
-- ---------------------------------------------------------------------------
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  creado_en timestamptz not null default now()
);

alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

create or replace function public.es_admin()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  select exists (
    select 1 from public.admins where user_id = auth.uid()
  );
$$;

revoke all on function public.es_admin() from public;
grant execute on function public.es_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Registro de pagos
-- ---------------------------------------------------------------------------
-- Pagos cargados a mano desde el panel (transferencias, efectivo, regalos).
create table if not exists public.pagos_manuales (
  id bigint generated always as identity primary key,
  kiosco_id uuid not null references public.kioscos(id) on delete restrict,
  monto numeric(12, 2) not null default 0 check (monto >= 0),
  metodo text not null
    check (metodo in ('transferencia', 'efectivo', 'regalo', 'otro')),
  cantidad integer not null check (cantidad > 0),
  unidad text not null check (unidad in ('dias', 'meses', 'anios')),
  nota text,
  activo_hasta_nuevo timestamptz not null,
  registrado_por uuid references auth.users(id) on delete set null,
  creado_en timestamptz not null default now()
);

alter table public.pagos_manuales enable row level security;
revoke all on public.pagos_manuales from anon, authenticated;

-- Los pagos de Mercado Pago ahora guardan también el monto cobrado.
alter table public.mp_subscription_payments
  add column if not exists monto numeric(12, 2);

drop function if exists public.aplicar_pago_suscripcion(uuid, text, text);

create or replace function public.aplicar_pago_suscripcion(
  p_kiosco_id uuid,
  p_preapproval_id text,
  p_payment_id text,
  p_monto numeric default null
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_inserted boolean;
begin
  if auth.role() <> 'service_role' then
    raise exception 'Solo el backend puede procesar pagos de suscripción';
  end if;

  perform 1
  from public.kioscos
  where id = p_kiosco_id and mp_preapproval_id = p_preapproval_id
  for update;
  if not found then
    raise exception 'La suscripción no corresponde al kiosco';
  end if;

  insert into public.mp_subscription_payments
    (payment_id, kiosco_id, preapproval_id, monto)
  values (p_payment_id, p_kiosco_id, p_preapproval_id, p_monto)
  on conflict (payment_id) do nothing
  returning true into v_inserted;

  if not coalesce(v_inserted, false) then
    return false;
  end if;

  update public.kioscos
  set activo_hasta = greatest(activo_hasta, now()) + interval '1 month 3 days',
      estado = 'activa'
  where id = p_kiosco_id;

  return true;
end;
$$;

revoke all on function public.aplicar_pago_suscripcion(uuid, text, text, numeric) from public;
revoke all on function public.aplicar_pago_suscripcion(uuid, text, text, numeric) from anon, authenticated;
grant execute on function public.aplicar_pago_suscripcion(uuid, text, text, numeric) to service_role;

-- ---------------------------------------------------------------------------
-- 4. Funciones del panel (solo administradores)
-- ---------------------------------------------------------------------------
create or replace function public.admin_listar_kioscos()
returns table (
  kiosco_id uuid,
  nombre text,
  email text,
  registrado_en timestamptz,
  estado text,
  activo_hasta timestamptz,
  mp_preapproval_id text,
  total_productos bigint,
  total_ventas bigint,
  ultima_venta timestamptz,
  total_pagado numeric,
  ultimo_pago timestamptz
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
begin
  if not public.es_admin() then
    raise exception 'No autorizado';
  end if;

  return query
  select
    k.id,
    k.nombre,
    coalesce(u.email::text, 'Sin email'),
    u.created_at,
    k.estado,
    k.activo_hasta,
    k.mp_preapproval_id,
    (select count(*) from public.productos_kiosco p where p.kiosco_id = k.id),
    (select count(*) from public.ventas v where v.kiosco_id = k.id),
    (select max(v.fecha) from public.ventas v where v.kiosco_id = k.id),
    coalesce((select sum(pm.monto) from public.pagos_manuales pm where pm.kiosco_id = k.id), 0)
      + coalesce((select sum(mp.monto) from public.mp_subscription_payments mp where mp.kiosco_id = k.id), 0),
    greatest(
      (select max(pm.creado_en) from public.pagos_manuales pm where pm.kiosco_id = k.id),
      (select max(mp.processed_at) from public.mp_subscription_payments mp where mp.kiosco_id = k.id)
    )
  from public.kioscos k
  left join auth.users u on u.id = k.owner_id
  order by u.created_at desc nulls last;
end;
$$;

revoke all on function public.admin_listar_kioscos() from public;
grant execute on function public.admin_listar_kioscos() to authenticated;

create or replace function public.admin_listar_pagos()
returns table (
  fecha timestamptz,
  kiosco_id uuid,
  kiosco_nombre text,
  email text,
  monto numeric,
  origen text,
  detalle text
)
language plpgsql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
begin
  if not public.es_admin() then
    raise exception 'No autorizado';
  end if;

  return query
  select * from (
    select
      pm.creado_en,
      pm.kiosco_id,
      k.nombre,
      coalesce(u.email::text, 'Sin email'),
      pm.monto,
      pm.metodo,
      concat_ws(' · ',
        pm.cantidad || ' ' || case pm.unidad
          when 'dias' then case when pm.cantidad = 1 then 'día' else 'días' end
          when 'meses' then case when pm.cantidad = 1 then 'mes' else 'meses' end
          else case when pm.cantidad = 1 then 'año' else 'años' end
        end,
        nullif(pm.nota, '')
      )
    from public.pagos_manuales pm
    join public.kioscos k on k.id = pm.kiosco_id
    left join auth.users u on u.id = k.owner_id
    union all
    select
      mp.processed_at,
      mp.kiosco_id,
      k.nombre,
      coalesce(u.email::text, 'Sin email'),
      coalesce(mp.monto, 0),
      'mercado_pago',
      'Cuota mensual'
    from public.mp_subscription_payments mp
    join public.kioscos k on k.id = mp.kiosco_id
    left join auth.users u on u.id = k.owner_id
  ) pagos
  order by 1 desc;
end;
$$;

revoke all on function public.admin_listar_pagos() from public;
grant execute on function public.admin_listar_pagos() to authenticated;

create or replace function public.admin_extender_kiosco(
  p_kiosco_id uuid,
  p_cantidad integer,
  p_unidad text,
  p_monto numeric default 0,
  p_metodo text default 'transferencia',
  p_nota text default null
)
returns timestamptz
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_intervalo interval;
  v_hasta timestamptz;
begin
  if not public.es_admin() then
    raise exception 'No autorizado';
  end if;
  if p_cantidad is null or p_cantidad < 1 or p_cantidad > 1000 then
    raise exception 'La cantidad debe estar entre 1 y 1000';
  end if;
  if p_monto is null or p_monto < 0 then
    raise exception 'El monto no puede ser negativo';
  end if;

  v_intervalo := case p_unidad
    when 'dias' then make_interval(days => p_cantidad)
    when 'meses' then make_interval(months => p_cantidad)
    when 'anios' then make_interval(years => p_cantidad)
  end;
  if v_intervalo is null then
    raise exception 'Unidad inválida';
  end if;

  update public.kioscos
  set activo_hasta = greatest(activo_hasta, now()) + v_intervalo,
      estado = 'activa'
  where id = p_kiosco_id
  returning activo_hasta into v_hasta;

  if v_hasta is null then
    raise exception 'No se encontró el kiosco';
  end if;

  insert into public.pagos_manuales
    (kiosco_id, monto, metodo, cantidad, unidad, nota, activo_hasta_nuevo, registrado_por)
  values
    (p_kiosco_id, p_monto, p_metodo, p_cantidad, p_unidad,
     nullif(trim(p_nota), ''), v_hasta, auth.uid());

  return v_hasta;
end;
$$;

revoke all on function public.admin_extender_kiosco(uuid, integer, text, numeric, text, text) from public;
grant execute on function public.admin_extender_kiosco(uuid, integer, text, numeric, text, text) to authenticated;

create or replace function public.admin_quitar_acceso(p_kiosco_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
begin
  if not public.es_admin() then
    raise exception 'No autorizado';
  end if;

  update public.kioscos
  set activo_hasta = now(),
      estado = 'pausada'
  where id = p_kiosco_id;

  if not found then
    raise exception 'No se encontró el kiosco';
  end if;
end;
$$;

revoke all on function public.admin_quitar_acceso(uuid) from public;
grant execute on function public.admin_quitar_acceso(uuid) to authenticated;

commit;

-- Para darte permisos de administrador, ejecutá esto una vez en el SQL Editor
-- con el email con el que entrás a la app:
-- insert into public.admins (user_id)
-- select id from auth.users where email = 'tu-email@ejemplo.com'
-- on conflict do nothing;
