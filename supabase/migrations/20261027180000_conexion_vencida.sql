-- Etapa 6: aviso de cuenta desconectada. Cuando n8n avisa que una credencial
-- "needs to be reconnected" (Google o Mercado Pago dejaron de renovar el
-- permiso), se anota acá; se borra al volver a conectar la cuenta.

alter table public.conexiones add column vencida_el timestamptz;

comment on column public.conexiones.vencida_el is
  'Cuándo se supo que el permiso dejó de servir (hay que volver a conectar). null si anda.';
