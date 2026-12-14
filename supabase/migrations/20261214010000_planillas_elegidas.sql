-- Verificación de Google (2026-12-14): en lugar de pedir permiso sobre todas
-- las planillas (spreadsheets), la app usa drive.file: solo puede abrir las
-- planillas que la empresa eligió con el selector de Google Drive (o las que
-- crea la app). Acá queda cuáles eligió cada empresa y con qué cuenta de
-- Google (si conecta otra cuenta, hay que volver a elegirlas). Solo la usa el
-- servidor (clave secreta). Tabla nueva: no se toca nada de lo que había.

create table public.planillas_elegidas (
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  -- Id del archivo de Google Drive (el de docs.google.com/spreadsheets/d/<id>).
  archivo_id text not null check (archivo_id ~ '^[A-Za-z0-9_-]{20,200}$'),
  -- Mail de la cuenta de Google con la que se eligió.
  cuenta text not null check (char_length(cuenta) <= 320),
  nombre text check (char_length(nombre) <= 300),
  elegida_el timestamptz not null default now(),
  primary key (empresa_id, archivo_id, cuenta)
);

alter table public.planillas_elegidas enable row level security;

grant all on public.planillas_elegidas to service_role;
