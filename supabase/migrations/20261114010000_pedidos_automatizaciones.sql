-- Pedidos de automatizaciones (pedido del usuario, 2026-11-14): lo que una
-- empresa quiere automatizar y no está en el catálogo, escrito por ella o
-- propuesto por el asistente («Contanos qué querés automatizar»). Cada empresa
-- ve solo los suyos (un pedido puede contar cosas de su negocio); el equipo de
-- vernatizaciones los ve todos desde el panel de Supabase y les cambia el
-- estado y la respuesta. Se crean desde el servidor (acción con la clave
-- secreta), con límites.

create table public.pedidos_automatizacion (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  usuario_id uuid references auth.users (id) on delete set null,
  texto text not null check (char_length(texto) between 10 and 1500),
  origen text not null default 'manual' check (origen in ('manual', 'asistente')),
  estado text not null default 'recibido'
    check (estado in ('recibido', 'en_estudio', 'planificada', 'hecha', 'descartada')),
  -- Lo que le contestamos a la empresa (se ve en su pantalla).
  respuesta text check (char_length(respuesta) <= 1500),
  -- Si se hizo (o ya existía), la automatización del catálogo que lo resuelve.
  automatizacion text check (char_length(automatizacion) <= 60),
  creado_el timestamptz not null default now(),
  actualizado_el timestamptz not null default now()
);

create index pedidos_automatizacion_empresa_idx on public.pedidos_automatizacion (empresa_id, creado_el desc);

alter table public.pedidos_automatizacion enable row level security;

create policy "Ver los pedidos de automatizaciones de mi empresa" on public.pedidos_automatizacion
  for select to authenticated
  using (empresa_id = (select privado.mi_empresa_id()));

grant select on public.pedidos_automatizacion to authenticated;
grant all on public.pedidos_automatizacion to service_role;
