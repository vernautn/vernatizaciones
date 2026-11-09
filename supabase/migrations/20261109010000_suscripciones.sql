-- Etapa 6b, módulo 6: baja de los mails promocionales.
-- Cada mail al que una empresa le escribe con fines comerciales (campañas,
-- cumpleaños, reseñas, clientes que dejaron de comprar…) tiene acá un
-- identificador al azar: el link de baja es /baja/<id> (sin el mail en la
-- URL). Si la persona se da de baja, esas automatizaciones dejan de escribirle.
-- Tabla nueva: no se toca nada de lo que había.
create table public.suscripciones (
  id text primary key check (id ~ '^[A-Za-z0-9_-]{22}$'),
  empresa_id uuid not null references public.empresas (id) on delete cascade,
  mail text not null check (char_length(mail) between 3 and 200 and mail = lower(mail)),
  creada_el timestamptz not null default now(),
  baja_el timestamptz,
  -- Desde el mail de qué automatización se dio de baja (para el panel).
  baja_desde text check (char_length(baja_desde) <= 60)
);

create unique index suscripciones_empresa_mail_key on public.suscripciones (empresa_id, mail);
create index suscripciones_bajas_idx on public.suscripciones (empresa_id) where baja_el is not null;

alter table public.suscripciones enable row level security;

create policy "Ver las suscripciones de mi empresa" on public.suscripciones
  for select to authenticated
  using (empresa_id = (select privado.mi_empresa_id()));

grant select on public.suscripciones to authenticated;
grant all on public.suscripciones to service_role;
