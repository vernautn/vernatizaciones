import "server-only";
import { anotarActividad } from "@/lib/datos/actividad";
import { nombreEmpresa, type Contexto } from "@/lib/datos/contexto";
import { borrarCredenciales, guardarCredencialMessenger } from "@/lib/n8n/credenciales";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { PaginaConectada } from "./oauth";

export interface ConexionMessengerServidor {
  conectada: boolean;
  credencial: string | null;
  /** Id de la página de Facebook. */
  cuentaId: string | null;
}

export async function leerConexionMessenger(empresaId: string): Promise<ConexionMessengerServidor> {
  const { data } = await supabaseAdmin()
    .from("conexiones")
    .select("conectada, n8n_credencial, cuenta_id")
    .eq("empresa_id", empresaId)
    .eq("proveedor", "messenger")
    .maybeSingle();
  return {
    conectada: Boolean(data?.conectada),
    credencial: data?.n8n_credencial ?? null,
    cuentaId: data?.cuenta_id ?? null,
  };
}

export function messengerUsable(c: ConexionMessengerServidor) {
  return c.conectada && Boolean(c.credencial && c.cuentaId);
}

/** Guarda la página que la empresa acaba de autorizar: credencial en n8n y estado en la base. */
export async function guardarConexionMessenger(ctx: Contexto, pagina: PaginaConectada) {
  const previa = await leerConexionMessenger(ctx.empresaId);
  const credencial = await guardarCredencialMessenger({
    empresa: await nombreEmpresa(ctx.empresaId),
    empresaId: ctx.empresaId,
    token: pagina.token,
    previa: previa.credencial,
  });

  const { error } = await supabaseAdmin().from("conexiones").upsert({
    empresa_id: ctx.empresaId,
    proveedor: "messenger",
    conectada: true,
    email: pagina.nombre || null,
    cuenta_id: pagina.id,
    conectada_el: new Date().toISOString(),
    vencida_el: null,
    permisos: pagina.permisos.join(" "),
    n8n_credencial: credencial,
  });
  if (error) {
    // La credencial nueva quedaría huérfana en n8n.
    if (credencial !== previa.credencial) {
      await borrarCredenciales([credencial]).catch((e) => console.error("guardarConexionMessenger (limpiar)", e));
    }
    // 23505: esa página ya está conectada en otra empresa.
    throw error;
  }
  await anotarActividad(ctx, "conecto", `Conectó la página de Facebook${pagina.nombre ? ` «${pagina.nombre}»` : ""}.`);
}
