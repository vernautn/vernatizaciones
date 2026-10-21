-- Etapa 4: Facturas recibidas a planilla.

-- Permisos de Google que dio cada empresa (los scopes que devolvió Google,
-- separados por espacios). Algunas automatizaciones piden permisos extra al
-- activarse (por ejemplo, leer mails), así que hay que saber cuáles hay.
alter table public.conexiones
  add column permisos text not null default '',
  add column n8n_credencial_drive text;

comment on column public.conexiones.permisos is
  'Scopes de Google otorgados, separados por espacios.';
comment on column public.conexiones.n8n_credencial_drive is
  'Id de la credencial googleDriveOAuth2Api de la empresa en n8n.';

-- Las conexiones hechas antes de este cambio tienen los permisos básicos.
update public.conexiones
set permisos = 'https://www.googleapis.com/auth/spreadsheets.readonly https://www.googleapis.com/auth/gmail.send'
where n8n_credencial_sheets is not null;

-- Mails de Gmail que la automatización de facturas ya procesó (bien o con
-- error), para no cargar dos veces la misma factura. Solo la usa el servidor.
create table public.facturas_vistas (
  automatizacion_id uuid not null references public.automatizaciones_activas (id) on delete cascade,
  mensaje_id text not null check (char_length(mensaje_id) between 1 and 100),
  vista_el timestamptz not null default now(),
  primary key (automatizacion_id, mensaje_id)
);

alter table public.facturas_vistas enable row level security;
grant all on public.facturas_vistas to service_role;
