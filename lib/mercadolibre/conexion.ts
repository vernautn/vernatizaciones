import "server-only";
import { anotarActividad } from "@/lib/datos/actividad";
import { nombreEmpresa, type Contexto } from "@/lib/datos/contexto";
import { borrarCredenciales, guardarCredencialMercadoLibre } from "@/lib/n8n/credenciales";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { cuentaDe, datosCredencialN8n, type TokensMercadoLibre } from "./oauth";

export interface ConexionMercadoLibreServidor {
  conectada: boolean;
  credencial: string | null;
  /** Id de usuario (vendedor) de Mercado Libre: con él se buscan sus preguntas y ventas. */
  cuenta: string | null;
}

export async function leerConexionMercadoLibre(empresaId: string): Promise<ConexionMercadoLibreServidor> {
  const { data } = await supabaseAdmin()
    .from("conexiones")
    .select("conectada, n8n_credencial, cuenta_id")
    .eq("empresa_id", empresaId)
    .eq("proveedor", "mercadolibre")
    .maybeSingle();
  return {
    conectada: Boolean(data?.conectada),
    credencial: data?.n8n_credencial ?? null,
    cuenta: data?.cuenta_id ?? null,
  };
}

export function mercadoLibreUsable(c: ConexionMercadoLibreServidor) {
  return c.conectada && Boolean(c.credencial && c.cuenta);
}

/** Guarda la cuenta que la empresa acaba de autorizar: credencial en n8n y estado en la base. */
export async function guardarConexionMercadoLibre(ctx: Contexto, tokens: TokensMercadoLibre) {
  const previa = await leerConexionMercadoLibre(ctx.empresaId);
  const credencial = await guardarCredencialMercadoLibre({
    empresa: await nombreEmpresa(ctx.empresaId),
    empresaId: ctx.empresaId,
    datos: datosCredencialN8n(tokens),
    previa: previa.credencial,
  });
  const { apodo } = await cuentaDe(tokens.access_token);

  const { error } = await supabaseAdmin().from("conexiones").upsert({
    empresa_id: ctx.empresaId,
    proveedor: "mercadolibre",
    conectada: true,
    email: apodo,
    cuenta_id: String(tokens.user_id),
    conectada_el: new Date().toISOString(),
    permisos: tokens.scope,
    n8n_credencial: credencial,
    vencida_el: null,
  });
  if (error) {
    // La credencial nueva quedaría huérfana en n8n.
    if (credencial !== previa.credencial) {
      await borrarCredenciales([credencial]).catch((e) => console.error("guardarConexionMercadoLibre (limpiar)", e));
    }
    // 23505: esa cuenta ya está conectada en otra empresa.
    throw error;
  }
  await anotarActividad(ctx, "conecto", `Conectó la cuenta de Mercado Libre${apodo ? ` ${apodo}` : ""}.`);
}
