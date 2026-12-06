begin;

-- Permitir cargos manuales en movimientos_cuenta (sin venta_id) y nota opcional
alter table public.movimientos_cuenta
  add column if not exists nota text not null default '';

alter table public.movimientos_cuenta
  drop constraint if exists movimientos_cuenta_check;

alter table public.movimientos_cuenta
  add constraint movimientos_cuenta_check
  check (
    (tipo = 'cargo' and medio_pago is null)
    or (tipo = 'pago' and venta_id is null and medio_pago is not null)
  );

-- Permitir eliminar clientes conservando el historial de ventas (cliente_id -> null)
alter table public.ventas
  drop constraint if exists ventas_cliente_id_fkey;

alter table public.ventas
  add constraint ventas_cliente_id_fkey
  foreign key (cliente_id) references public.clientes(id) on delete set null;

alter table public.ventas
  drop constraint if exists ventas_cliente_fiado_check;

alter table public.ventas
  add constraint ventas_cliente_fiado_check
  check (medio_pago = 'fiado' or cliente_id is null);

commit;
