import "server-only";
import { obtenerAutomatizacion } from "@/lib/catalogo";
import { nombreEmpresa } from "@/lib/datos/contexto";
import type { ConfigAutomatizacion, SlugAutomatizacion } from "@/lib/datos/tipos";
import { faltaEnGoogle, leerConexionGoogle } from "@/lib/google/conexion";
import { leerConexionMercadoLibre, mercadoLibreUsable } from "@/lib/mercadolibre/conexion";
import { leerConexionMercadoPago, mercadoPagoUsable } from "@/lib/mercadopago/conexion";
import { instagramUsable, leerConexionInstagram } from "@/lib/instagram/conexion";
import { leerConexionMessenger, messengerUsable } from "@/lib/messenger/conexion";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { leerConexionWhatsApp, whatsappUsable } from "@/lib/whatsapp/conexion";
import { sincronizarWorkflow, usaMotor } from "./motor";

/** Lo que el workflow de n8n necesita saber de la empresa. */
export async function empresaParaMotor(empresaId: string) {
  const [empresa, google, mercadoPago, whatsapp, instagram, messenger, mercadoLibre] = await Promise.all([
    nombreEmpresa(empresaId),
    leerConexionGoogle(empresaId),
    leerConexionMercadoPago(empresaId),
    leerConexionWhatsApp(empresaId),
    leerConexionInstagram(empresaId),
    leerConexionMessenger(empresaId),
    leerConexionMercadoLibre(empresaId),
  ]);
  return {
    empresa,
    google: {
      sheets: google.credencialSheets,
      gmail: google.credencialGmail,
      drive: google.credencialDrive,
      calendar: google.credencialCalendar,
    },
    mercadoPago: { credencial: mercadoPago.credencial, cuenta: mercadoPago.cuenta },
    mercadoLibre: { credencial: mercadoLibre.credencial, cuenta: mercadoLibre.cuenta },
    whatsapp: { credencial: whatsapp.credencial, numeroId: whatsapp.numeroId },
    instagram: { credencial: instagram.credencial, cuenta: instagram.cuentaId },
    messenger: { credencial: messenger.credencial },
  };
}

export interface ResultadoSincronizacion {
  id: string;
  tipo: string;
  resultado: "actualizado" | "salteado" | "error";
  motivo?: string;
}

/**
 * Vuelve a armar desde su plantilla el workflow de cada automatización que
 * ya está en n8n (o que está activa). Hace falta cada vez que cambia una
 * plantilla: si no, los workflows existentes siguen con la versión vieja.
 */
export async function sincronizarTodo(
  filtro: { empresaId?: string; soloLasQue?: (auto: NonNullable<ReturnType<typeof obtenerAutomatizacion>>) => boolean } = {},
): Promise<ResultadoSincronizacion[]> {
  let consulta = supabaseAdmin()
    .from("automatizaciones_activas")
    .select("id, empresa_id, tipo, config, estado, n8n_workflow_id, creada_el");
  if (filtro.empresaId) consulta = consulta.eq("empresa_id", filtro.empresaId);
  const { data: filas, error } = await consulta;
  if (error) throw error;

  const resultados: ResultadoSincronizacion[] = [];
  for (const fila of filas ?? []) {
    const base = { id: fila.id, tipo: fila.tipo };
    const auto = obtenerAutomatizacion(fila.tipo);
    if (filtro.soloLasQue && !(auto && filtro.soloLasQue(auto))) continue;
    if (!usaMotor(fila.tipo) || (fila.estado !== "activa" && !fila.n8n_workflow_id)) {
      resultados.push({ ...base, resultado: "salteado", motivo: "no está en n8n" });
      continue;
    }
    if (auto?.requiereMercadoPago && !mercadoPagoUsable(await leerConexionMercadoPago(fila.empresa_id))) {
      resultados.push({ ...base, resultado: "salteado", motivo: "falta la conexión de Mercado Pago" });
      continue;
    }
    if (auto?.requiereMercadoLibre && !mercadoLibreUsable(await leerConexionMercadoLibre(fila.empresa_id))) {
      resultados.push({ ...base, resultado: "salteado", motivo: "falta la conexión de Mercado Libre" });
      continue;
    }
    if (auto?.requiereWhatsApp && !whatsappUsable(await leerConexionWhatsApp(fila.empresa_id))) {
      resultados.push({ ...base, resultado: "salteado", motivo: "falta la conexión de WhatsApp" });
      continue;
    }
    if (auto?.requiereInstagram && !instagramUsable(await leerConexionInstagram(fila.empresa_id))) {
      resultados.push({ ...base, resultado: "salteado", motivo: "falta la conexión de Instagram" });
      continue;
    }
    if (auto?.requiereMessenger && !messengerUsable(await leerConexionMessenger(fila.empresa_id))) {
      resultados.push({ ...base, resultado: "salteado", motivo: "falta la conexión de Facebook" });
      continue;
    }
    const falta = auto?.requiereGoogle ? faltaEnGoogle(await leerConexionGoogle(fila.empresa_id), fila.tipo) : null;
    if (falta) {
      resultados.push({ ...base, resultado: "salteado", motivo: `falta ${falta === "conexion" ? "la conexión" : "permisos"} de Google` });
      continue;
    }
    try {
      const workflowId = await sincronizarWorkflow({
        id: fila.id,
        tipo: fila.tipo as SlugAutomatizacion,
        config: fila.config as ConfigAutomatizacion,
        estado: fila.estado === "activa" ? "activa" : "pausada",
        workflowId: fila.n8n_workflow_id,
        creadaEl: fila.creada_el,
        ...(await empresaParaMotor(fila.empresa_id)),
      });
      if (workflowId !== fila.n8n_workflow_id) {
        await supabaseAdmin().from("automatizaciones_activas").update({ n8n_workflow_id: workflowId }).eq("id", fila.id);
      }
      resultados.push({ ...base, resultado: "actualizado" });
    } catch (e) {
      console.error("sincronizarTodo", fila.id, e);
      resultados.push({ ...base, resultado: "error", motivo: e instanceof Error ? e.message.slice(0, 300) : String(e) });
    }
  }
  return resultados;
}
