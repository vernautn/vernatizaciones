-- Etapa 6b, módulo 1 (seguridad y monitoreo): registro de actividad.
-- Quién hizo qué en la cuenta (activar, pausar, editar, probar, conectar o
-- desconectar cuentas) y lo que hizo el sistema solo (reintentos, eventos
-- recuperados, cuentas que dejaron de dar permiso). Lo escribe solo el
-- servidor; cada empresa ve lo suyo.

create table public.actividad (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  -- null: lo hizo el sistema.
  usuario_id uuid references auth.users (id) on delete set null,
  usuario_email text check (char_length(usuario_email) <= 200),
  accion text not null check (char_length(accion) <= 40),
  detalle text not null check (char_length(detalle) <= 600),
  fecha timestamptz not null default now()
);

create index actividad_empresa_fecha_idx on public.actividad (empresa_id, fecha desc);

alter table public.actividad enable row level security;

create policy "Ver la actividad de mi empresa" on public.actividad
  for select to authenticated
  using (empresa_id = (select privado.mi_empresa_id()));

grant select on public.actividad to authenticated;
grant all on public.actividad to service_role;
