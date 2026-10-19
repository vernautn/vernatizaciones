-- Esquema inicial de vernatizaciones.
-- Cada empresa ve solo lo suyo (RLS). Las lecturas se hacen con la sesión del
-- usuario; las escrituras sensibles (activar, pausar, conexiones, ejecuciones)
-- las hace el servidor con la clave secreta, después de verificar al usuario.

-- ---------- tablas ----------

create table public.empresas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(trim(nombre)) between 2 and 120),
  rubro text not null check (rubro in ('comercio', 'servicios', 'gastronomia', 'industria', 'otro')),
  herramientas text[] not null default '{}'
    check (herramientas <@ array['gmail', 'sheets', 'whatsapp', 'mercadopago', 'otra']),
  creada_el timestamptz not null default now()
);

-- Usuario <-> empresa. En la v1 cada usuario pertenece a una sola empresa.
create table public.perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  rol text not null default 'duenio' check (rol in ('duenio', 'miembro')),
  creado_el timestamptz not null default now()
);
create index perfiles_empresa_idx on public.perfiles (empresa_id);

create table public.automatizaciones_activas (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  tipo text not null check (
    tipo in ('seguimiento-clientes', 'facturas-a-planilla', 'recordatorio-cobros', 'resumen-diario')
  ),
  config jsonb not null default '{}',
  estado text not null default 'activa' check (estado in ('activa', 'pausada', 'error')),
  n8n_workflow_id text,
  token_formulario text unique,
  ultima_ejecucion_el timestamptz,
  creada_el timestamptz not null default now(),
  actualizada_el timestamptz not null default now(),
  -- En la v1, una instancia de cada automatización por empresa.
  unique (empresa_id, tipo)
);

create table public.ejecuciones (
  id uuid primary key default gen_random_uuid(),
  automatizacion_id uuid not null references public.automatizaciones_activas (id) on delete cascade,
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  fecha timestamptz not null default now(),
  resultado text not null check (resultado in ('ok', 'error')),
  detalle text not null default '' check (char_length(detalle) <= 2000),
  n8n_ejecucion_id text
);
create index ejecuciones_empresa_fecha_idx on public.ejecuciones (empresa_id, fecha desc);
create index ejecuciones_automatizacion_idx on public.ejecuciones (automatizacion_id);

create table public.conexiones (
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  proveedor text not null check (proveedor in ('google')),
  conectada boolean not null default false,
  email text,
  conectada_el timestamptz,
  primary key (empresa_id, proveedor)
);

-- Pedidos de "Avisarme" en las automatizaciones de Próximamente.
create table public.avisos (
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  slug text not null check (char_length(slug) <= 60),
  creado_el timestamptz not null default now(),
  primary key (empresa_id, slug)
);

-- ---------- función auxiliar (fuera del esquema expuesto por la API) ----------

create schema if not exists privado;
grant usage on schema privado to authenticated, service_role;

create or replace function privado.mi_empresa_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select empresa_id from public.perfiles where id = (select auth.uid())
$$;

revoke execute on function privado.mi_empresa_id() from public, anon;
grant execute on function privado.mi_empresa_id() to authenticated;

-- ---------- RLS ----------

alter table public.empresas enable row level security;
alter table public.perfiles enable row level security;
alter table public.automatizaciones_activas enable row level security;
alter table public.ejecuciones enable row level security;
alter table public.conexiones enable row level security;
alter table public.avisos enable row level security;

create policy "Ver mi empresa" on public.empresas
  for select to authenticated
  using (id = (select privado.mi_empresa_id()));

create policy "Ver mi perfil" on public.perfiles
  for select to authenticated
  using (id = (select auth.uid()));

create policy "Ver las automatizaciones de mi empresa" on public.automatizaciones_activas
  for select to authenticated
  using (empresa_id = (select privado.mi_empresa_id()));

create policy "Ver las ejecuciones de mi empresa" on public.ejecuciones
  for select to authenticated
  using (empresa_id = (select privado.mi_empresa_id()));

create policy "Ver las conexiones de mi empresa" on public.conexiones
  for select to authenticated
  using (empresa_id = (select privado.mi_empresa_id()));

create policy "Ver los avisos de mi empresa" on public.avisos
  for select to authenticated
  using (empresa_id = (select privado.mi_empresa_id()));

create policy "Pedir avisos para mi empresa" on public.avisos
  for insert to authenticated
  with check (empresa_id = (select privado.mi_empresa_id()));

-- ---------- permisos de la API ----------
-- El proyecto no expone tablas nuevas automáticamente: se otorga lo justo.

grant select on public.empresas, public.perfiles, public.automatizaciones_activas,
  public.ejecuciones, public.conexiones, public.avisos to authenticated;
grant insert on public.avisos to authenticated;

grant all on public.empresas, public.perfiles, public.automatizaciones_activas,
  public.ejecuciones, public.conexiones, public.avisos to service_role;

-- ---------- onboarding ----------

-- Crea la empresa del usuario que llama, su perfil y su fila de conexión,
-- todo junto. Solo se puede usar una vez por usuario.
create or replace function public.crear_empresa(
  p_nombre text,
  p_rubro text,
  p_herramientas text[]
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
  v_empresa uuid;
begin
  if v_usuario is null then
    raise exception 'Tenés que iniciar sesión.';
  end if;
  if exists (select 1 from public.perfiles where id = v_usuario) then
    raise exception 'Tu usuario ya tiene una empresa.';
  end if;

  insert into public.empresas (nombre, rubro, herramientas)
  values (trim(p_nombre), p_rubro, coalesce(p_herramientas, '{}'))
  returning id into v_empresa;

  insert into public.perfiles (id, empresa_id) values (v_usuario, v_empresa);
  insert into public.conexiones (empresa_id, proveedor) values (v_empresa, 'google');

  return v_empresa;
end;
$$;

revoke execute on function public.crear_empresa(text, text, text[]) from public, anon;
grant execute on function public.crear_empresa(text, text, text[]) to authenticated;
