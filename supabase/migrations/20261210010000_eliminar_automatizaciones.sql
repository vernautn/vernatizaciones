-- Eliminar una automatización (pedido del usuario, 2026-12-10).
-- No se borra la fila: queda con estado «eliminada» para conservar su Historial,
-- sus indicadores y el registro de devoluciones (que se borrarían en cascada).
-- La empresa puede volver a activarla: la regla «una por tipo» cuenta solo las vigentes.

alter table public.automatizaciones_activas
  add column if not exists eliminada_el timestamptz;

alter table public.automatizaciones_activas
  drop constraint if exists automatizaciones_activas_estado_check;
alter table public.automatizaciones_activas
  add constraint automatizaciones_activas_estado_check
  check (estado in ('activa', 'pausada', 'error', 'eliminada'));

alter table public.automatizaciones_activas
  drop constraint if exists automatizaciones_activas_empresa_id_tipo_key;
create unique index if not exists automatizaciones_activas_vigente_por_tipo
  on public.automatizaciones_activas (empresa_id, tipo)
  where estado <> 'eliminada';
