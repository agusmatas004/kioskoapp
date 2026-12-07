begin;

create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  creado_en timestamptz not null default now()
);

alter table public.admins enable row level security;

drop policy if exists "admins: leer propio" on public.admins;
create policy "admins: leer propio" on public.admins
  for select to authenticated
  using (user_id = auth.uid());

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

create or replace function public.admin_listar_kioscos()
returns table (
  kiosco_id uuid,
  nombre text,
  email text,
  estado text,
  activo_hasta timestamptz,
  mp_preapproval_id text,
  total_productos bigint,
  total_ventas bigint,
  ultima_venta timestamptz
)
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
begin
  if not public.es_admin() then
    raise exception 'No autorizado';
  end if;

  return query
  select
    k.id as kiosco_id,
    k.nombre,
    coalesce(u.email::text, 'Sin email') as email,
    k.estado,
    k.activo_hasta,
    k.mp_preapproval_id,
    (select count(*) from public.productos_kiosco pk where pk.kiosco_id = k.id) as total_productos,
    (select count(*) from public.ventas v where v.kiosco_id = k.id) as total_ventas,
    (select max(v.fecha) from public.ventas v where v.kiosco_id = k.id) as ultima_venta
  from public.kioscos k
  left join auth.users u on u.id = k.owner_id
  order by k.activo_hasta desc nulls last, k.nombre asc;
end;
$$;

revoke all on function public.admin_listar_kioscos() from public;
grant execute on function public.admin_listar_kioscos() to authenticated;

create or replace function public.admin_actualizar_suscripcion(
  p_kiosco_id uuid,
  p_estado text,
  p_dias integer default 30
)
returns table (
  kiosco_id uuid,
  estado text,
  activo_hasta timestamptz
)
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_hasta timestamptz;
begin
  if not public.es_admin() then
    raise exception 'No autorizado';
  end if;
  if p_estado not in ('prueba', 'activa', 'pausada') then
    raise exception 'Estado inválido';
  end if;

  if p_estado = 'pausada' then
    v_hasta := now() - interval '1 minute';
  else
    v_hasta := now() + make_interval(days => greatest(1, coalesce(p_dias, 30)));
  end if;

  update public.kioscos
  set estado = p_estado,
      activo_hasta = v_hasta
  where id = p_kiosco_id;

  if not found then
    raise exception 'No se encontró el kiosco';
  end if;

  return query
  select k.id, k.estado, k.activo_hasta
  from public.kioscos k
  where k.id = p_kiosco_id;
end;
$$;

revoke all on function public.admin_actualizar_suscripcion(uuid, text, integer) from public;
grant execute on function public.admin_actualizar_suscripcion(uuid, text, integer) to authenticated;

commit;

-- Para habilitar tu cuenta personal como admin, ejecutá esto una vez en el SQL Editor:
-- insert into public.admins (user_id)
-- select id from auth.users where email = 'tu-email@ejemplo.com'
-- on conflict do nothing;
