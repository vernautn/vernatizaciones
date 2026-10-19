/*
  Configuración pública de Supabase. Si faltan las variables, la app sigue
  andando con los datos simulados de la etapa 1 (lib/datos/demo.ts).
*/
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_CLAVE_PUBLICA = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

export const supabaseConfigurado = Boolean(SUPABASE_URL && SUPABASE_CLAVE_PUBLICA);
