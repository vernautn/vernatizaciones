-- Etapa 6b, módulo 7: los números del negocio para la pantalla «Indicadores».
-- «Indicadores del negocio» (n8n) los calcula una vez por día con las planillas
-- de la empresa y los guarda acá: una fila por automatización y por día (la
-- última es la que muestra el panel). Tabla nueva: no se toca nada de lo que había.
create table public.indicadores (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  automatizacion_id uuid not null references public.automatizaciones_activas (id) on delete cascade,
  -- El último día cerrado que incluyen los números (hora de Argentina).
  fecha date not null,
  datos jsonb not null check (jsonb_typeof(datos) = 'object' and pg_column_size(datos) < 200000),
  creado_el timestamptz not null default now(),
  unique (automatizacion_id, fecha)
);

create index indicadores_empresa_fecha_idx on public.indicadores (empresa_id, fecha desc);

alter table public.indicadores enable row level security;

create policy "Ver los indicadores de mi empresa" on public.indicadores
  for select to authenticated
  using (empresa_id = (select privado.mi_empresa_id()));

grant select on public.indicadores to authenticated;
grant all on public.indicadores to service_role;
