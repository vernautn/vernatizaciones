-- La crea Supabase con la opción "Enable automatic RLS". Es la función de un
-- event trigger: no hace falta que se pueda llamar desde la API.
-- (En un proyecto creado sin esa opción, esta función no existe: salteá este archivo.)
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
