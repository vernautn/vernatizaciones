import "server-only";
import { obtenerAutomatizacion } from "@/lib/catalogo";
import { idDePlanilla } from "@/lib/catalogo/validacion";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { gidDePlanilla } from "./plantillas";

/*
  Las planillas de Google que usa una empresa: las que configuró en sus
  automatizaciones (los campos de tipo «planilla» del catálogo). Las usan
  «Revisión de tus planillas» y «Copia de seguridad de tus planillas»
  (POST /api/n8n/planillas). Una misma planilla puede estar en varias
  automatizaciones (o en varias pestañas): va una vez, con todos sus usos.
*/

export interface UsoDePlanilla {
  automatizacion: string;
  /** El nombre del campo en la configuración (por ejemplo, «Planilla de gastos»). */
  campo: string;
  /** La pestaña del link (#gid=…), o "" si no dice. */
  gid: string;
  /** Las columnas de la planilla modelo de ese campo (las que esperamos encontrar). */
  columnas: string[];
  pausada: boolean;
}

export interface PlanillaDeEmpresa {
  id: string;
  usos: UsoDePlanilla[];
}

export async function planillasDeEmpresa(automatizacionId: string) {
  const admin = supabaseAdmin();
  const { data: propia } = await admin
    .from("automatizaciones_activas")
    .select("empresa_id, empresas(nombre)")
    .eq("id", automatizacionId)
    .maybeSingle();
  if (!propia) return null;

  const { data: activas, error } = await admin
    .from("automatizaciones_activas")
    .select("tipo, estado, config")
    .eq("empresa_id", propia.empresa_id)
    .neq("id", automatizacionId)
    .order("creada_el", { ascending: true });
  if (error) throw new Error(`No se pudo leer la base: ${error.message}`);

  const porId = new Map<string, PlanillaDeEmpresa>();
  for (const a of activas ?? []) {
    const auto = obtenerAutomatizacion(a.tipo);
    if (!auto) continue;
    const config = (a.config ?? {}) as Record<string, unknown>;
    for (const campo of auto.campos.filter((c) => c.tipo === "planilla")) {
      const url = typeof config[campo.id] === "string" ? (config[campo.id] as string) : "";
      const id = idDePlanilla(url);
      if (!id) continue;
      const planilla = porId.get(id) ?? { id, usos: [] };
      planilla.usos.push({
        automatizacion: auto.titulo,
        campo: campo.etiqueta,
        gid: gidDePlanilla(url),
        columnas: campo.modelo?.columnas ?? [],
        pausada: a.estado === "pausada",
      });
      porId.set(id, planilla);
    }
  }

  return {
    empresa: (propia.empresas as { nombre: string } | null)?.nombre ?? "",
    planillas: [...porId.values()],
  };
}
