-- Etapa 7: al crear el proyecto de producción, Supabase expone por defecto
-- todas las tablas a «anon» y «authenticated» (RLS igual las protege). Se deja
-- lo justo, como en el proyecto de pruebas. En un proyecto que ya está así,
-- no cambia nada.
revoke select, insert, update, delete on all tables in schema public from anon, authenticated;
alter default privileges for role postgres in schema public revoke select, insert, update, delete on tables from anon, authenticated;
grant select on public.empresas, public.perfiles, public.automatizaciones_activas, public.ejecuciones,
  public.conexiones, public.avisos, public.mensajes, public.actividad, public.eventos_pendientes,
  public.copias_planillas, public.devoluciones, public.suscripciones, public.indicadores to authenticated;
grant insert on public.avisos to authenticated;
