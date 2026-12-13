begin;

-- Plan de cada kiosco: mensual o anual (se actualiza con cada pago de Mercado Pago).
alter table public.kioscos
  add column if not exists plan text not null default 'mensual';

alter table public.kioscos
  drop constraint if exists kioscos_plan_check;
alter table public.kioscos
  add constraint kioscos_plan_check check (plan in ('mensual', 'anual'));

-- Cuántos meses de acceso dio cada pago de Mercado Pago (1 = mensual, 12 = anual).
alter table public.mp_subscription_payments
  add column if not exists meses integer not null default 1;

drop function if exists public.aplicar_pago_suscripcion(uuid, text, text, numeric);

create or replace function public.aplicar_pago_suscripcion(
  p_kiosco_id uuid,
  p_preapproval_id text,
  p_payment_id text,
  p_monto numeric default null,
  p_meses integer default 1
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_inserted boolean;
  v_meses integer := case when p_meses = 12 then 12 else 1 end;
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
    (payment_id, kiosco_id, preapproval_id, monto, meses)
  values (p_payment_id, p_kiosco_id, p_preapproval_id, p_monto, v_meses)
  on conflict (payment_id) do nothing
  returning true into v_inserted;

  if not coalesce(v_inserted, false) then
    return false;
  end if;

  update public.kioscos
  set activo_hasta = greatest(activo_hasta, now())
        + make_interval(months => v_meses) + interval '3 days',
      estado = 'activa',
      plan = case when v_meses = 12 then 'anual' else 'mensual' end
  where id = p_kiosco_id;

  return true;
end;
$$;

revoke all on function public.aplicar_pago_suscripcion(uuid, text, text, numeric, integer) from public;
revoke all on function public.aplicar_pago_suscripcion(uuid, text, text, numeric, integer) from anon, authenticated;
grant execute on function public.aplicar_pago_suscripcion(uuid, text, text, numeric, integer) to service_role;

-- El panel distingue cuotas mensuales y anuales.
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
      case when mp.meses = 12 then 'Cuota anual' else 'Cuota mensual' end
    from public.mp_subscription_payments mp
    join public.kioscos k on k.id = mp.kiosco_id
    left join auth.users u on u.id = k.owner_id
  ) pagos
  order by 1 desc;
end;
$$;

revoke all on function public.admin_listar_pagos() from public;
grant execute on function public.admin_listar_pagos() to authenticated;

commit;
