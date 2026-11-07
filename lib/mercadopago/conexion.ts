import "server-only";
import { anotarActividad } from "@/lib/datos/actividad";
import { nombreEmpresa, type Contexto } from "@/lib/datos/contexto";
import { borrarCredenciales, guardarCredencialMercadoPago } from "@/lib/n8n/credenciales";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { cuentaDe, datosCredencialN8n, mercadoPagoConfigurado, type TokensMercadoPago } from "./oauth";

export interface ConexionMercadoPagoServidor {
  conectada: boolean;
  credencial: string | null;
  /** Id de usuario de Mercado Pago (para quedarse con los pagos que recibe). */
  cuenta: string | null;
}

export async function leerConexionMercadoPago(empresaId: string): Promise<ConexionMercadoPagoServidor> {
  const { data } = await supabaseAdmin()
    .from("conexiones")
    .select("conectada, n8n_credencial, cuenta_id")
    .eq("empresa_id", empresaId)
    .eq("proveedor", "mercadopago")
    .maybeSingle();
  return {
    conectada: Boolean(data?.conectada),
    credencial: data?.n8n_credencial ?? null,
    cuenta: data?.cuenta_id ?? null,
  };
}

/** Si las automatizaciones pueden usar la cuenta (sin OAuth configurado, alcanza la simulada). */
export function mercadoPagoUsable(c: ConexionMercadoPagoServidor) {
  return c.conectada && (!mercadoPagoConfigurado || Boolean(c.credencial));
}

/** Guarda la cuenta que la empresa acaba de autorizar: credencial en n8n y estado en la base. */
export async function guardarConexionMercadoPago(ctx: Contexto, tokens: TokensMercadoPago) {
  const previa = await leerConexionMercadoPago(ctx.empresaId);
  const credencial = await guardarCredencialMercadoPago({
    empresa: await nombreEmpresa(ctx.empresaId),
    empresaId: ctx.empresaId,
    datos: datosCredencialN8n(tokens),
    previa: previa.credencial,
  });

  const { error } = await supabaseAdmin().from("conexiones").upsert({
    empresa_id: ctx.empresaId,
    proveedor: "mercadopago",
    conectada: true,
    email: await cuentaDe(tokens.access_token),
    cuenta_id: String(tokens.user_id),
    conectada_el: new Date().toISOString(),
    n8n_credencial: credencial,
    vencida_el: null,
  });
  if (error) {
    // La credencial nueva quedaría huérfana en n8n.
    if (credencial !== previa.credencial) {
      await borrarCredenciales([credencial]).catch((e) => console.error("guardarConexionMercadoPago (limpiar)", e));
    }
    throw error;
  }
  await anotarActividad(ctx, "conecto", "Conectó la cuenta de Mercado Pago.");
}
