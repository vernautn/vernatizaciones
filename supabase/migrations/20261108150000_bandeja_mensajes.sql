-- Etapa 6b, módulo 5: bandeja de mensajes del panel (WhatsApp e Instagram).
-- Solo se agregan columnas (nada se borra ni se cambia de lo que había).

-- La clasificación de cada mensaje que llega (la anota n8n después de
-- responder, con lo que dijo la IA) y si alguien de la empresa ya lo atendió.
alter table public.mensajes
  add column categoria text check (categoria in ('presupuesto', 'pedido', 'turno', 'reclamo', 'consulta', 'otra')),
  add column derivar boolean,
  add column insatisfecho boolean,
  add column motivo text check (char_length(motivo) <= 300),
  add column atendido_el timestamptz,
  add column atendido_por uuid references auth.users (id) on delete set null;

comment on column public.mensajes.derivar is
  'Mensajes que llegan: la IA dijo que hace falta una persona (null en los anteriores a la bandeja).';
comment on column public.mensajes.insatisfecho is 'Mensajes que llegan: la IA vio al cliente molesto o disconforme.';
comment on column public.mensajes.atendido_el is
  'Mensajes que llegan: cuándo alguien de la empresa marcó la conversación como atendida.';

-- Lo que espera a una persona (la bandeja y su contador lo buscan seguido).
create index mensajes_sin_atender_idx on public.mensajes (empresa_id, fecha desc)
  where direccion = 'entrante' and atendido_el is null;
create index mensajes_atendido_por_idx on public.mensajes (atendido_por);
