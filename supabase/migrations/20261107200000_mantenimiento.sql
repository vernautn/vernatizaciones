-- Etapa 6b, módulo 1 (seguridad y monitoreo): mantenimiento automático.

-- Lo último que se sabe de cada automatización en n8n (aunque no haya anotado
-- nada en el Historial) y los reintentos automáticos de las que corren por
-- horario.
alter table public.automatizaciones_activas
  add column ultima_vuelta_el timestamptz,
  add column ultima_vuelta_ok boolean,
  add column reintento_el timestamptz,
  add column reintentos_seguidos integer not null default 0;

-- Lo que llegó (un formulario, un mensaje) cuando n8n no respondía: se guarda
-- y el mantenimiento lo vuelve a mandar. La empresa lo puede ver (es suyo);
-- escribe solo el servidor.
create table public.eventos_pendientes (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  automatizacion_id uuid not null references public.automatizaciones_activas (id) on delete cascade,
  origen text not null check (origen in ('formulario', 'whatsapp', 'instagram')),
  datos jsonb not null,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'entregado', 'descartado')),
  intentos integer not null default 0,
  proximo_el timestamptz not null default now(),
  ultimo_error text check (char_length(ultimo_error) <= 500),
  creado_el timestamptz not null default now()
);

create index eventos_pendientes_proximos_idx on public.eventos_pendientes (estado, proximo_el);
create index eventos_pendientes_empresa_idx on public.eventos_pendientes (empresa_id, creado_el desc);

alter table public.eventos_pendientes enable row level security;

create policy "Ver los eventos pendientes de mi empresa" on public.eventos_pendientes
  for select to authenticated
  using (empresa_id = (select privado.mi_empresa_id()));

grant select on public.eventos_pendientes to authenticated;
grant all on public.eventos_pendientes to service_role;

-- Hasta dónde revisó el mantenimiento (por ejemplo, la última ejecución del
-- workflow de errores). Solo el servidor.
create table public.mantenimiento (
  clave text primary key check (char_length(clave) <= 100),
  valor text not null check (char_length(valor) <= 200),
  actualizado_el timestamptz not null default now()
);

alter table public.mantenimiento enable row level security;
grant all on public.mantenimiento to service_role;
