-- El período de prueba de las cuentas nuevas pasa de 14 a 7 días.
-- No modifica los kioscos que ya existen.
alter table public.kioscos
  alter column activo_hasta set default (now() + interval '7 days');
