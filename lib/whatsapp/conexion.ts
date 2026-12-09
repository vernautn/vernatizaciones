import "server-only";
import { nombreEmpresa, type Contexto } from "@/lib/datos/contexto";
import { borrarCredenciales, guardarCredencialWhatsApp } from "@/lib/n8n/credenciales";
import { supabaseAdmin } from "@/lib/supabase/admin";

export interface ConexionWhatsAppServidor {
  conectada: boolean;
  credencial: string | null;
  /** Identificador del número en la API de WhatsApp Cloud. */
  numeroId: string | null;
}

export async function leerConexionWhatsApp(empresaId: string): Promise<ConexionWhatsAppServidor> {
  const { data } = await supabaseAdmin()
    .from("conexiones")
    .select("conectada, n8n_credencial, cuenta_id")
    .eq("empresa_id", empresaId)
    .eq("proveedor", "whatsapp")
    .maybeSingle();
  return {
    conectada: Boolean(data?.conectada),
    credencial: data?.n8n_credencial ?? null,
    numeroId: data?.cuenta_id ?? null,
  };
}

export function whatsappUsable(c: ConexionWhatsAppServidor) {
  return c.conectada && Boolean(c.credencial && c.numeroId);
}

/** Guarda el número que conectó la empresa: credencial en n8n y estado en la base. */
export async function guardarConexionWhatsApp(
  ctx: Contexto,
  { numeroId, token, numero }: { numeroId: string; token: string; numero: string },
) {
  const previa = await leerConexionWhatsApp(ctx.empresaId);
  const credencial = await guardarCredencialWhatsApp({
    empresa: await nombreEmpresa(ctx.empresaId),
    empresaId: ctx.empresaId,
    token,
    previa: previa.credencial,
  });

  const { error } = await supabaseAdmin().from("conexiones").upsert({
    empresa_id: ctx.empresaId,
    proveedor: "whatsapp",
    conectada: true,
    email: numero,
    cuenta_id: numeroId,
    conectada_el: new Date().toISOString(),
    vencida_el: null,
    n8n_credencial: credencial,
  });
  if (error) {
    // La credencial nueva quedaría huérfana en n8n.
    if (credencial !== previa.credencial) {
      await borrarCredenciales([credencial]).catch((e) => console.error("guardarConexionWhatsApp (limpiar)", e));
    }
    // 23505: ese número ya está conectado en otra empresa.
    throw error;
  }
}
