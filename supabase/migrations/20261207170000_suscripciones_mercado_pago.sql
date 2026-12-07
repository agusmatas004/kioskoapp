begin;

create extension if not exists pg_cron;

alter table public.kioscos
  add column if not exists estado text not null default 'prueba',
  add column if not exists activo_hasta timestamptz not null
    default (now() + interval '14 days'),
  add column if not exists mp_preapproval_id text;

alter table public.kioscos
  drop constraint if exists kioscos_estado_suscripcion_check;
alter table public.kioscos
  add constraint kioscos_estado_suscripcion_check
  check (estado in ('prueba', 'activa', 'pausada'));

create or replace function public.kiosco_activo(k uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  select exists (
    select 1
    from public.kioscos
    where id = k and activo_hasta > now()
  );
$$;

revoke all on function public.kiosco_activo(uuid) from public;
grant execute on function public.kiosco_activo(uuid) to authenticated, service_role;

create or replace function public.crear_kiosco_para_usuario_nuevo()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
begin
  insert into public.kioscos (nombre, owner_id)
  select 'Mi Kiosco', new.id
  where not exists (
    select 1 from public.kioscos where owner_id = new.id
  );
  return new;
end;
$$;

drop trigger if exists crear_kiosco_despues_de_registro on auth.users;
create trigger crear_kiosco_despues_de_registro
  after insert on auth.users
  for each row execute function public.crear_kiosco_para_usuario_nuevo();

insert into public.kioscos (nombre, owner_id)
select 'Mi Kiosco', users.id
from auth.users as users
where not exists (
  select 1 from public.kioscos where owner_id = users.id
);

drop policy if exists "kiosco propio" on public.kioscos;
drop policy if exists "kioscos: leer propio" on public.kioscos;
create policy "kioscos: leer propio" on public.kioscos
  for select to authenticated
  using (owner_id = auth.uid());

revoke insert, update, delete on public.kioscos from anon, authenticated;
grant select on public.kioscos to authenticated;

drop policy if exists "productos propios" on public.productos_kiosco;
create policy "productos propios: leer" on public.productos_kiosco
  for select to authenticated
  using (kiosco_id in (
    select id from public.kioscos where owner_id = auth.uid()
  ));
create policy "productos propios: insertar activo" on public.productos_kiosco
  for insert to authenticated
  with check (
    kiosco_id in (select id from public.kioscos where owner_id = auth.uid())
    and public.kiosco_activo(kiosco_id)
  );
create policy "productos propios: actualizar activo" on public.productos_kiosco
  for update to authenticated
  using (
    kiosco_id in (select id from public.kioscos where owner_id = auth.uid())
    and public.kiosco_activo(kiosco_id)
  )
  with check (
    kiosco_id in (select id from public.kioscos where owner_id = auth.uid())
    and public.kiosco_activo(kiosco_id)
  );
create policy "productos propios: eliminar activo" on public.productos_kiosco
  for delete to authenticated
  using (
    kiosco_id in (select id from public.kioscos where owner_id = auth.uid())
    and public.kiosco_activo(kiosco_id)
  );

drop policy if exists "ventas propias" on public.ventas;
create policy "ventas propias: leer" on public.ventas
  for select to authenticated
  using (kiosco_id in (
    select id from public.kioscos where owner_id = auth.uid()
  ));
create policy "ventas propias: insertar activo" on public.ventas
  for insert to authenticated
  with check (
    kiosco_id in (select id from public.kioscos where owner_id = auth.uid())
    and public.kiosco_activo(kiosco_id)
  );
create policy "ventas propias: actualizar activo" on public.ventas
  for update to authenticated
  using (
    kiosco_id in (select id from public.kioscos where owner_id = auth.uid())
    and public.kiosco_activo(kiosco_id)
  )
  with check (
    kiosco_id in (select id from public.kioscos where owner_id = auth.uid())
    and public.kiosco_activo(kiosco_id)
  );
create policy "ventas propias: eliminar activo" on public.ventas
  for delete to authenticated
  using (
    kiosco_id in (select id from public.kioscos where owner_id = auth.uid())
    and public.kiosco_activo(kiosco_id)
  );

drop policy if exists "items propios" on public.venta_items;
create policy "items propios: leer" on public.venta_items
  for select to authenticated
  using (venta_id in (
    select v.id
    from public.ventas as v
    join public.kioscos as k on k.id = v.kiosco_id
    where k.owner_id = auth.uid()
  ));
create policy "items propios: insertar activo" on public.venta_items
  for insert to authenticated
  with check (exists (
    select 1
    from public.ventas as v
    join public.kioscos as k on k.id = v.kiosco_id
    where v.id = venta_id
      and k.owner_id = auth.uid()
      and public.kiosco_activo(k.id)
  ));
create policy "items propios: actualizar activo" on public.venta_items
  for update to authenticated
  using (exists (
    select 1
    from public.ventas as v
    join public.kioscos as k on k.id = v.kiosco_id
    where v.id = venta_id
      and k.owner_id = auth.uid()
      and public.kiosco_activo(k.id)
  ))
  with check (exists (
    select 1
    from public.ventas as v
    join public.kioscos as k on k.id = v.kiosco_id
    where v.id = venta_id
      and k.owner_id = auth.uid()
      and public.kiosco_activo(k.id)
  ));
create policy "items propios: eliminar activo" on public.venta_items
  for delete to authenticated
  using (exists (
    select 1
    from public.ventas as v
    join public.kioscos as k on k.id = v.kiosco_id
    where v.id = venta_id
      and k.owner_id = auth.uid()
      and public.kiosco_activo(k.id)
  ));

drop policy if exists "catalogo: agregar" on public.productos_catalogo;
create policy "catalogo: agregar con kiosco activo" on public.productos_catalogo
  for insert to authenticated
  with check (exists (
    select 1 from public.kioscos as k
    where k.owner_id = auth.uid() and public.kiosco_activo(k.id)
  ));

drop policy if exists "catalogo: completar marca" on public.productos_catalogo;
create policy "catalogo: completar marca con kiosco activo" on public.productos_catalogo
  for update to authenticated
  using (
    marca_id is null
    and exists (
      select 1 from public.kioscos as k
      where k.owner_id = auth.uid() and public.kiosco_activo(k.id)
    )
  )
  with check (
    marca_id is not null
    and exists (
      select 1 from public.kioscos as k
      where k.owner_id = auth.uid() and public.kiosco_activo(k.id)
    )
  );

drop policy if exists "marcas: agregar" on public.marcas;
create policy "marcas: agregar con kiosco activo" on public.marcas
  for insert to authenticated
  with check (exists (
    select 1 from public.kioscos as k
    where k.owner_id = auth.uid() and public.kiosco_activo(k.id)
  ));

drop policy if exists "clientes del kiosco propio" on public.clientes;
create policy "clientes del kiosco propio: leer" on public.clientes
  for select to authenticated
  using (kiosco_id in (
    select id from public.kioscos where owner_id = auth.uid()
  ));
create policy "clientes del kiosco propio: insertar activo" on public.clientes
  for insert to authenticated
  with check (
    kiosco_id in (select id from public.kioscos where owner_id = auth.uid())
    and public.kiosco_activo(kiosco_id)
  );
create policy "clientes del kiosco propio: actualizar activo" on public.clientes
  for update to authenticated
  using (
    kiosco_id in (select id from public.kioscos where owner_id = auth.uid())
    and public.kiosco_activo(kiosco_id)
  )
  with check (
    kiosco_id in (select id from public.kioscos where owner_id = auth.uid())
    and public.kiosco_activo(kiosco_id)
  );
create policy "clientes del kiosco propio: eliminar activo" on public.clientes
  for delete to authenticated
  using (
    kiosco_id in (select id from public.kioscos where owner_id = auth.uid())
    and public.kiosco_activo(kiosco_id)
  );

drop policy if exists "turnos del kiosco propio" on public.turnos_caja;
create policy "turnos del kiosco propio: leer" on public.turnos_caja
  for select to authenticated
  using (kiosco_id in (
    select id from public.kioscos where owner_id = auth.uid()
  ));
create policy "turnos del kiosco propio: insertar activo" on public.turnos_caja
  for insert to authenticated
  with check (
    kiosco_id in (select id from public.kioscos where owner_id = auth.uid())
    and public.kiosco_activo(kiosco_id)
  );
create policy "turnos del kiosco propio: actualizar activo" on public.turnos_caja
  for update to authenticated
  using (
    kiosco_id in (select id from public.kioscos where owner_id = auth.uid())
    and public.kiosco_activo(kiosco_id)
  )
  with check (
    kiosco_id in (select id from public.kioscos where owner_id = auth.uid())
    and public.kiosco_activo(kiosco_id)
  );
create policy "turnos del kiosco propio: eliminar activo" on public.turnos_caja
  for delete to authenticated
  using (
    kiosco_id in (select id from public.kioscos where owner_id = auth.uid())
    and public.kiosco_activo(kiosco_id)
  );

drop policy if exists "retiros del kiosco propio" on public.retiros_caja;
create policy "retiros del kiosco propio: leer" on public.retiros_caja
  for select to authenticated
  using (turno_caja_id in (
    select tc.id
    from public.turnos_caja as tc
    join public.kioscos as k on k.id = tc.kiosco_id
    where k.owner_id = auth.uid()
  ));
create policy "retiros del kiosco propio: insertar activo" on public.retiros_caja
  for insert to authenticated
  with check (turno_caja_id in (
    select tc.id
    from public.turnos_caja as tc
    join public.kioscos as k on k.id = tc.kiosco_id
    where k.owner_id = auth.uid() and public.kiosco_activo(k.id)
  ));
create policy "retiros del kiosco propio: actualizar activo" on public.retiros_caja
  for update to authenticated
  using (turno_caja_id in (
    select tc.id
    from public.turnos_caja as tc
    join public.kioscos as k on k.id = tc.kiosco_id
    where k.owner_id = auth.uid() and public.kiosco_activo(k.id)
  ))
  with check (turno_caja_id in (
    select tc.id
    from public.turnos_caja as tc
    join public.kioscos as k on k.id = tc.kiosco_id
    where k.owner_id = auth.uid() and public.kiosco_activo(k.id)
  ));
create policy "retiros del kiosco propio: eliminar activo" on public.retiros_caja
  for delete to authenticated
  using (turno_caja_id in (
    select tc.id
    from public.turnos_caja as tc
    join public.kioscos as k on k.id = tc.kiosco_id
    where k.owner_id = auth.uid() and public.kiosco_activo(k.id)
  ));

drop policy if exists "movimientos de clientes propios" on public.movimientos_cuenta;
create policy "movimientos de clientes propios: leer" on public.movimientos_cuenta
  for select to authenticated
  using (cliente_id in (
    select c.id
    from public.clientes as c
    join public.kioscos as k on k.id = c.kiosco_id
    where k.owner_id = auth.uid()
  ));
create policy "movimientos de clientes propios: insertar activo" on public.movimientos_cuenta
  for insert to authenticated
  with check (cliente_id in (
    select c.id
    from public.clientes as c
    join public.kioscos as k on k.id = c.kiosco_id
    where k.owner_id = auth.uid() and public.kiosco_activo(k.id)
  ));
create policy "movimientos de clientes propios: actualizar activo" on public.movimientos_cuenta
  for update to authenticated
  using (cliente_id in (
    select c.id
    from public.clientes as c
    join public.kioscos as k on k.id = c.kiosco_id
    where k.owner_id = auth.uid() and public.kiosco_activo(k.id)
  ))
  with check (cliente_id in (
    select c.id
    from public.clientes as c
    join public.kioscos as k on k.id = c.kiosco_id
    where k.owner_id = auth.uid() and public.kiosco_activo(k.id)
  ));
create policy "movimientos de clientes propios: eliminar activo" on public.movimientos_cuenta
  for delete to authenticated
  using (cliente_id in (
    select c.id
    from public.clientes as c
    join public.kioscos as k on k.id = c.kiosco_id
    where k.owner_id = auth.uid() and public.kiosco_activo(k.id)
  ));

create table if not exists public.mp_subscription_payments (
  payment_id text primary key,
  kiosco_id uuid not null references public.kioscos(id) on delete restrict,
  preapproval_id text not null,
  processed_at timestamptz not null default now()
);

alter table public.mp_subscription_payments enable row level security;
revoke all on public.mp_subscription_payments from anon, authenticated;
grant all on public.mp_subscription_payments to service_role;

create or replace function public.aplicar_pago_suscripcion(
  p_kiosco_id uuid,
  p_preapproval_id text,
  p_payment_id text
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

  insert into public.mp_subscription_payments (payment_id, kiosco_id, preapproval_id)
  values (p_payment_id, p_kiosco_id, p_preapproval_id)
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

revoke all on function public.aplicar_pago_suscripcion(uuid, text, text) from public;
revoke all on function public.aplicar_pago_suscripcion(uuid, text, text) from anon, authenticated;
grant execute on function public.aplicar_pago_suscripcion(uuid, text, text) to service_role;

create or replace function public.pausar_kioscos_vencidos()
returns void
language sql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  update public.kioscos
  set estado = 'pausada'
  where activo_hasta <= now() and estado <> 'pausada';
$$;

revoke all on function public.pausar_kioscos_vencidos() from public, anon, authenticated;
grant execute on function public.pausar_kioscos_vencidos() to service_role;

do $$
begin
  if not exists (
    select 1 from cron.job where jobname = 'pausar-kioscos-vencidos'
  ) then
    perform cron.schedule(
      'pausar-kioscos-vencidos',
      '*/15 * * * *',
      'select public.pausar_kioscos_vencidos()'
    );
  end if;
end;
$$;

commit;
