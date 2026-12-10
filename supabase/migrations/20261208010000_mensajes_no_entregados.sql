-- Respuestas que Meta no entregó (WhatsApp manda un aviso «failed» después de
-- aceptar el envío). Solo suma columnas: no toca lo que ya hay.
--   no_entregado: el motivo, para la bandeja (null = no hubo aviso de error).
--   no_entregado_el: cuándo avisó Meta.
alter table public.mensajes
  add column if not exists no_entregado text check (char_length(no_entregado) <= 300),
  add column if not exists no_entregado_el timestamptz;
