import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "./config";
import type { Database } from "./tipos-db";

/**
 * Cliente con la clave secreta: saltea RLS. Solo en el servidor y siempre
 * después de verificar a qué empresa pertenece el usuario.
 */
export function supabaseAdmin() {
  const clave = process.env.SUPABASE_SECRET_KEY;
  if (!clave) throw new Error("Falta SUPABASE_SECRET_KEY en .env.local");
  return createClient<Database>(SUPABASE_URL, clave, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
