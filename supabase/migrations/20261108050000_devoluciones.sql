-- Etapa 6b, módulo 2: pedidos de devolución de Mercado Pago con aprobación
-- humana (#19). Alguien de la empresa la pide desde el panel; recién cuando
-- alguien la aprueba, la web le pide a n8n que la haga (con el id del pedido
-- como clave de idempotencia: reintentar no devuelve dos veces).
-- Estados: pendiente → en_curso → hecha | error (se puede reintentar);
-- pendiente → rechazada. La empresa ve los suyos; escribe solo el servidor.

create table public.devoluciones (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  automatizacion_id uuid not null references public.automatizaciones_activas (id) on delete cascade,
  pago_id text not null check (pago_id ~ '^[0-9]{1,20}$'),
  monto numeric(14, 2) not null check (monto > 0),
  monto_pago numeric(14, 2) not null check (monto_pago > 0),
  cliente text not null default '' check (char_length(cliente) <= 200),
  motivo text not null default '' check (char_length(motivo) <= 300),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'en_curso', 'hecha', 'rechazada', 'error')),
  pedida_por text,
  pedida_el timestamptz not null default now(),
  resuelta_por text,
  resuelta_el timestamptz,
  devolucion_id text check (char_length(devolucion_id) <= 50),
  resultado text check (char_length(resultado) <= 500)
);

create index devoluciones_empresa_idx on public.devoluciones (empresa_id, pedida_el desc);

alter table public.devoluciones enable row level security;

create policy "Ver las devoluciones de mi empresa" on public.devoluciones
  for select to authenticated
  using (empresa_id = (select privado.mi_empresa_id()));

grant select on public.devoluciones to authenticated;
grant all on public.devoluciones to service_role;
