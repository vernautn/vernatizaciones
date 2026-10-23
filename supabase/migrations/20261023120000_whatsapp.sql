-- Etapa 5: Respuestas automáticas con IA por WhatsApp.

-- WhatsApp (y más adelante Instagram) como cuentas que conecta la empresa.
-- En la conexión de WhatsApp, cuenta_id es el identificador del número de
-- teléfono en la API de WhatsApp Cloud (así se sabe de qué empresa es cada
-- mensaje que llega) y email, el número para mostrar.
alter table public.conexiones drop constraint conexiones_proveedor_check;
alter table public.conexiones add constraint conexiones_proveedor_check
  check (proveedor in ('google', 'mercadopago', 'whatsapp', 'instagram'));

-- Un número de WhatsApp conectado pertenece a una sola empresa: si no, no se
-- sabría a quién mandarle cada mensaje que llega.
create unique index conexiones_whatsapp_numero_key on public.conexiones (cuenta_id)
  where proveedor = 'whatsapp' and conectada;

-- Los mensajes de las conversaciones (los que llegan y los que respondemos),
-- para que la IA conteste con el contexto de lo que se venía hablando.
create table public.mensajes (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  automatizacion_id uuid references public.automatizaciones_activas (id) on delete set null,
  canal text not null check (canal in ('whatsapp', 'instagram')),
  contacto text not null check (char_length(contacto) between 1 and 100),
  nombre text check (char_length(nombre) <= 200),
  direccion text not null check (direccion in ('entrante', 'saliente')),
  texto text not null check (char_length(texto) <= 5000),
  -- Id del mensaje en WhatsApp: Meta puede mandar dos veces el mismo aviso.
  mensaje_id text check (char_length(mensaje_id) <= 200),
  fecha timestamptz not null default now()
);

create unique index mensajes_canal_mensaje_id_key on public.mensajes (canal, mensaje_id);
create index mensajes_conversacion_idx on public.mensajes (empresa_id, canal, contacto, fecha desc);
create index mensajes_automatizacion_id_idx on public.mensajes (automatizacion_id);

alter table public.mensajes enable row level security;

create policy "Ver los mensajes de mi empresa" on public.mensajes
  for select to authenticated
  using (empresa_id = (select privado.mi_empresa_id()));

grant select on public.mensajes to authenticated;
grant all on public.mensajes to service_role;
