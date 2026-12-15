import "server-only";
import type { AutomatizacionCatalogo } from "@/lib/catalogo";
import { idDePlanilla } from "@/lib/catalogo/validacion";
import type { ConfigAutomatizacion } from "@/lib/datos/tipos";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { googleConfigurado } from "./oauth";
import { ALCANCES, separarPermisos } from "./permisos";

/*
  Planillas que la empresa eligió con el selector de Google Drive.

  La app pide drive.file (no «todas tus planillas»): Google solo la deja abrir
  las planillas que la persona eligió con el selector (Google Picker) o las que
  creó la app. El acceso queda para esa cuenta de Google; acá anotamos cuáles
  eligió para avisar antes de activar una automatización con una planilla que
  la app no va a poder abrir.

  Las empresas que conectaron Google antes del cambio tienen el permiso amplio
  (spreadsheets) y pueden seguir usando cualquier planilla.
*/

/** Datos que necesita el navegador para abrir el selector (null si no está configurado). */
export function configuracionSelector() {
  const clientId = process.env.GOOGLE_CLIENT_ID ?? "";
  const apiKey = process.env.GOOGLE_PICKER_API_KEY ?? "";
  const appId = process.env.GOOGLE_PROYECTO_NUMERO ?? "";
  if (!googleConfigurado || !clientId || !apiKey || !/^\d+$/.test(appId)) return null;
  return { clientId, apiKey, appId };
}

interface CuentaGoogle {
  email: string | null;
  /** Tiene el permiso viejo sobre todas las planillas. */
  amplio: boolean;
}

async function cuentaGoogle(empresaId: string): Promise<CuentaGoogle> {
  const { data } = await supabaseAdmin()
    .from("conexiones")
    .select("conectada, email, permisos")
    .eq("empresa_id", empresaId)
    .eq("proveedor", "google")
    .maybeSingle();
  if (!data?.conectada) return { email: null, amplio: false };
  return {
    email: data.email ?? null,
    amplio: separarPermisos(data.permisos).includes(ALCANCES.editarPlanillas),
  };
}

/** Los ids de las planillas que la empresa eligió con la cuenta conectada. */
async function idsElegidos(empresaId: string, cuenta: string) {
  const { data, error } = await supabaseAdmin()
    .from("planillas_elegidas")
    .select("archivo_id")
    .eq("empresa_id", empresaId)
    .eq("cuenta", cuenta);
  if (error) throw error;
  return (data ?? []).map((f) => f.archivo_id);
}

/** Lo que muestra cada campo de planilla: si hace falta elegirla y cuáles ya se eligieron. */
export async function estadoPlanillas(empresaId: string) {
  const cuenta = await cuentaGoogle(empresaId);
  return {
    email: cuenta.email,
    amplio: cuenta.amplio,
    elegidas: cuenta.email && !cuenta.amplio ? await idsElegidos(empresaId, cuenta.email) : [],
  };
}

/** Anota una planilla elegida con el selector. */
export async function anotarPlanillaElegida(empresaId: string, archivoId: string, nombre: string | null) {
  const cuenta = await cuentaGoogle(empresaId);
  if (!cuenta.email) return false;
  const { error } = await supabaseAdmin()
    .from("planillas_elegidas")
    .upsert(
      {
        empresa_id: empresaId,
        archivo_id: archivoId,
        cuenta: cuenta.email,
        nombre: nombre?.slice(0, 300) ?? null,
        elegida_el: new Date().toISOString(),
      },
      { onConflict: "empresa_id,archivo_id,cuenta" },
    );
  if (error) throw error;
  return true;
}

/**
 * Los campos de planilla de esta configuración que la app no va a poder abrir
 * (no se eligieron con el selector). Vacío si no hace falta elegirlas.
 */
export async function planillasSinElegir(
  empresaId: string,
  auto: AutomatizacionCatalogo,
  config: ConfigAutomatizacion,
): Promise<string[]> {
  if (!auto.requiereGoogle || !configuracionSelector()) return [];
  const cuenta = await cuentaGoogle(empresaId);
  // Sin cuenta conectada, el aviso es otro (problemaConCuentas).
  if (!cuenta.email || cuenta.amplio) return [];
  const elegidas = new Set(await idsElegidos(empresaId, cuenta.email));
  return auto.campos
    .filter((c) => c.tipo === "planilla")
    .filter((c) => {
      const id = idDePlanilla(String(config[c.id] ?? ""));
      return id !== null && !elegidas.has(id);
    })
    .map((c) => c.etiqueta);
}

/** El mensaje para la empresa cuando faltan planillas por elegir. */
export function avisoPlanillasSinElegir(etiquetas: string[]) {
  const lista = etiquetas.map((e) => `«${e}»`).join(", ");
  return etiquetas.length === 1
    ? `Para que podamos abrir la planilla de ${lista}, tocá «Elegir en Google Drive» al lado del link y elegila.`
    : `Para que podamos abrir tus planillas, tocá «Elegir en Google Drive» en cada una: ${lista}.`;
}
