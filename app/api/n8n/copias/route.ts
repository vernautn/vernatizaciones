import { z } from "zod";
import { secretoValido } from "@/lib/n8n/secreto";
import { supabaseAdmin } from "@/lib/supabase/admin";

/*
  «Copia de seguridad de tus planillas» anota acá qué copia corresponde a
  cada planilla y si la última verificación salió bien (tabla
  copias_planillas). Si la copia que teníamos ya no existe (la borraron), se
  olvida y en la próxima vuelta se crea otra.

  POST /api/n8n/copias
  Header: x-vz-secreto: <N8N_CALLBACK_SECRET>
  Body:   { "automatizacion_id": "<uuid>", "copias": "<JSON: [{ planilla_id, copia_id, titulo, celdas, verificada, perdida }]>" }
*/

const ID_DE_GOOGLE = /^[A-Za-z0-9_-]{10,100}$/;

const Copia = z.object({
  planilla_id: z.string().regex(ID_DE_GOOGLE),
  copia_id: z.string().max(100).default(""),
  titulo: z.string().max(200).default(""),
  celdas: z.number().int().min(0).max(10_000_000).default(0),
  verificada: z.boolean().default(false),
  perdida: z.boolean().default(false),
});

const Cuerpo = z.object({
  automatizacion_id: z.uuid(),
  copias: z
    .string()
    .max(200_000)
    .transform((texto, ctx) => {
      try {
        return JSON.parse(texto) as unknown;
      } catch {
        ctx.addIssue({ code: "custom", message: "copias no es JSON" });
        return z.NEVER;
      }
    })
    .pipe(z.array(Copia).max(200)),
});

export async function POST(request: Request) {
  if (!secretoValido(request)) {
    return Response.json({ ok: false, error: "No autorizado" }, { status: 401 });
  }
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return Response.json({ ok: false, error: "El cuerpo tiene que ser JSON" }, { status: 400 });
  }
  const datos = Cuerpo.safeParse(json);
  if (!datos.success) {
    return Response.json({ ok: false, error: "Datos inválidos", detalle: z.treeifyError(datos.error) }, { status: 400 });
  }

  const admin = supabaseAdmin();
  const { data: automatizacion } = await admin
    .from("automatizaciones_activas")
    .select("id, empresa_id, tipo")
    .eq("id", datos.data.automatizacion_id)
    .maybeSingle();
  if (!automatizacion || automatizacion.tipo !== "copia-planillas") {
    return Response.json({ ok: false, error: "No existe esa automatización" }, { status: 404 });
  }

  const perdidas = datos.data.copias.filter((c) => c.perdida).map((c) => c.planilla_id);
  const guardar = datos.data.copias.filter((c) => !c.perdida && ID_DE_GOOGLE.test(c.copia_id));
  const fecha = new Date().toISOString();

  if (perdidas.length) {
    const { error } = await admin
      .from("copias_planillas")
      .delete()
      .eq("automatizacion_id", automatizacion.id)
      .in("planilla_id", perdidas);
    if (error) console.error("olvidar copias perdidas", error);
  }
  if (guardar.length) {
    const { error } = await admin.from("copias_planillas").upsert(
      guardar.map((c) => ({
        automatizacion_id: automatizacion.id,
        empresa_id: automatizacion.empresa_id,
        planilla_id: c.planilla_id,
        copia_id: c.copia_id,
        titulo: c.titulo,
        celdas: c.celdas,
        verificada: c.verificada,
        copiada_el: fecha,
      })),
    );
    if (error) {
      console.error("anotar copias", error);
      return Response.json({ ok: false, error: "No se pudo guardar" }, { status: 500 });
    }
  }
  return Response.json({ ok: true, guardadas: guardar.length, olvidadas: perdidas.length });
}
