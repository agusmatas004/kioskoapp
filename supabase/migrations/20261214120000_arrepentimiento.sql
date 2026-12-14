begin;

-- Solicitudes del Botón de arrepentimiento (Ley 24.240 / Res. 424/2020).
create table if not exists public.solicitudes_arrepentimiento (
  id bigint generated always as identity primary key,
  creado_en timestamptz not null default now(),
  email text not null check (char_length(email) between 3 and 254),
  motivo text check (char_length(motivo) <= 1000),
  user_id uuid references auth.users(id) on delete set null,
  kiosco_id uuid references public.kioscos(id) on delete set null,
  estado text not null default 'pendiente'
    check (estado in ('pendiente', 'resuelta')),
  resuelta_en timestamptz
);

alter table public.solicitudes_arrepentimiento enable row level security;
revoke all on public.solicitudes_arrepentimiento from anon, authenticated;

-- Cualquiera puede enviar una solicitud (aunque no haya iniciado sesión).
create or replace function public.solicitar_arrepentimiento(
  p_email text,
  p_motivo text default null
)
returns bigint
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_id bigint;
  v_kiosco uuid;
begin
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(v_email) > 254 then
    raise exception 'Ingresá un email válido';
  end if;
  if char_length(coalesce(p_motivo, '')) > 1000 then
    raise exception 'El motivo es demasiado largo';
  end if;

  -- Evita envíos repetidos: una solicitud pendiente por email cada 24 horas.
  if exists (
    select 1 from public.solicitudes_arrepentimiento
    where email = v_email
      and estado = 'pendiente'
      and creado_en > now() - interval '24 hours'
  ) then
    raise exception 'Ya recibimos tu solicitud. Te vamos a contactar por email.';
  end if;

  if auth.uid() is not null then
    select id into v_kiosco from public.kioscos where owner_id = auth.uid();
  end if;

  insert into public.solicitudes_arrepentimiento (email, motivo, user_id, kiosco_id)
  values (v_email, nullif(trim(p_motivo), ''), auth.uid(), v_kiosco)
  returning id into v_id;

  return v_id;
end;
$$;

revoke all on function public.solicitar_arrepentimiento(text, text) from public;
grant execute on function public.solicitar_arrepentimiento(text, text) to anon, authenticated;

create or replace function public.admin_listar_arrepentimientos()
returns table (
  id bigint,
  creado_en timestamptz,
  email text,
  motivo text,
  kiosco_nombre text,
  email_cuenta text,
  estado text,
  resuelta_en timestamptz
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
    s.id,
    s.creado_en,
    s.email,
    s.motivo,
    k.nombre,
    u.email::text,
    s.estado,
    s.resuelta_en
  from public.solicitudes_arrepentimiento s
  left join public.kioscos k on k.id = s.kiosco_id
  left join auth.users u on u.id = s.user_id
  order by (s.estado = 'pendiente') desc, s.creado_en desc;
end;
$$;

revoke all on function public.admin_listar_arrepentimientos() from public;
grant execute on function public.admin_listar_arrepentimientos() to authenticated;

create or replace function public.admin_resolver_arrepentimiento(p_id bigint)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
begin
  if not public.es_admin() then
    raise exception 'No autorizado';
  end if;

  update public.solicitudes_arrepentimiento
  set estado = 'resuelta', resuelta_en = now()
  where id = p_id;

  if not found then
    raise exception 'No se encontró la solicitud';
  end if;
end;
$$;

revoke all on function public.admin_resolver_arrepentimiento(bigint) from public;
grant execute on function public.admin_resolver_arrepentimiento(bigint) to authenticated;

commit;
