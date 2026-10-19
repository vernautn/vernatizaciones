import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_CLAVE_PUBLICA, SUPABASE_URL } from "./config";
import type { Database } from "./tipos-db";

let cliente: SupabaseClient<Database> | null = null;

/** Cliente para el navegador: usa la sesión del usuario y respeta RLS. */
export function supabaseNavegador() {
  cliente ??= createBrowserClient<Database>(SUPABASE_URL, SUPABASE_CLAVE_PUBLICA);
  return cliente;
}
