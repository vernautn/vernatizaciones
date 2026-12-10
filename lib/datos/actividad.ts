import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { Contexto } from "./contexto";

/*
  Registro de actividad (Historial → «Cambios en tu cuenta»): quién hizo qué en
  la cuenta y lo que hizo el sistema solo. Nunca frena la acción que lo anota:
  si no se puede guardar, queda en el log del servidor.
*/

export type AccionActividad =
  | "activo"
  | "edito"
  | "pauso"
  | "reanudo"
  | "elimino"
  | "probo"
  | "conecto"
  | "desconecto"
  | "reintento"
  | "recupero"
  | "vencio"
  | "devolucion";

/** Lo hizo una persona (con su sesión) o el sistema (solo la empresa). */
type Quien = Contexto | { empresaId: string };

export async function anotarActividad(quien: Quien, accion: AccionActividad, detalle: string) {
  const persona = "usuarioId" in quien ? quien : null;
  const { error } = await supabaseAdmin()
    .from("actividad")
    .insert({
      empresa_id: quien.empresaId,
      usuario_id: persona?.usuarioId ?? null,
      usuario_email: persona?.email || null,
      accion,
      detalle: detalle.slice(0, 600),
    });
  if (error) console.error("anotarActividad", accion, error);
}
