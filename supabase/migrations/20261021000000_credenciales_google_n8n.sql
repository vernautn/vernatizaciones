-- Etapa 3: conexión real con Google.
-- Los tokens de Google de cada empresa viven solo en n8n, como credenciales
-- (cifradas por n8n). Acá se guardan únicamente sus ids, para que los
-- workflows las usen y para borrarlas al desconectar.

alter table public.conexiones
  add column n8n_credencial_sheets text,
  add column n8n_credencial_gmail text;

comment on column public.conexiones.n8n_credencial_sheets is
  'Id de la credencial googleSheetsOAuth2Api de la empresa en n8n.';
comment on column public.conexiones.n8n_credencial_gmail is
  'Id de la credencial gmailOAuth2 de la empresa en n8n.';
