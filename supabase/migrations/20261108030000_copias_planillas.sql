-- Etapa 6b, módulo 1: «Copia de seguridad de tus planillas» (#98 y #99).
-- Qué copia corresponde a cada planilla de la empresa y cómo salió la última
-- verificación. La empresa la puede ver (para encontrar sus copias); escribe
-- solo el servidor. También suma el tipo nuevo al check.

create table public.copias_planillas (
  automatizacion_id uuid not null references public.automatizaciones_activas (id) on delete cascade,
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  planilla_id text not null check (char_length(planilla_id) <= 100),
  copia_id text not null check (char_length(copia_id) <= 100),
  titulo text not null default '' check (char_length(titulo) <= 200),
  celdas integer not null default 0,
  verificada boolean not null default false,
  copiada_el timestamptz not null default now(),
  primary key (automatizacion_id, planilla_id)
);

create index copias_planillas_empresa_idx on public.copias_planillas (empresa_id);

alter table public.copias_planillas enable row level security;

create policy "Ver las copias de mi empresa" on public.copias_planillas
  for select to authenticated
  using (empresa_id = (select privado.mi_empresa_id()));

grant select on public.copias_planillas to authenticated;
grant all on public.copias_planillas to service_role;

alter table public.automatizaciones_activas drop constraint automatizaciones_activas_tipo_check;
alter table public.automatizaciones_activas add constraint automatizaciones_activas_tipo_check check (
  tipo in (
    'seguimiento-clientes', 'facturas-a-planilla', 'recordatorio-cobros', 'resumen-diario',
    'pago-mercadopago-venta', 'alerta-stock-bajo', 'respuestas-ia-mensajes', 'respuestas-ia-instagram',
    'saludo-cumpleanos', 'pedido-resena', 'recordatorio-turnos', 'clientes-inactivos',
    'vencimientos-proveedores', 'reporte-semanal-ventas', 'resumen-mensual-mercadopago', 'aviso-venta-grande',
    'consultas-sin-compra', 'lista-clientes', 'reserva-turnos', 'aviso-problemas', 'revision-planillas',
    'copia-planillas'
  )
);
