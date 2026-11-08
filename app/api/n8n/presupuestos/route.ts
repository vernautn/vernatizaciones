import { z } from "zod";
import { secretoValido } from "@/lib/n8n/secreto";
import { linkPresupuesto } from "@/lib/presupuestos/servidor";
import { NUMERO_PRESUPUESTO } from "@/lib/presupuestos/token";
import { supabaseAdmin } from "@/lib/supabase/admin";

/*
  «Presupuestos» pide acá los links que van en los mails: uno por presupuesto,
  firmado con el secreto de la web (n8n no puede firmar). Solo arma links: no
  guarda nada.

  POST /api/n8n/presupuestos
  Header: x-vz-secreto: <N8N_CALLBACK_SECRET>
  Body:   { "automatizacion_id": "<uuid>", "presupuestos": "<JSON: [{ numero, mail }]>" }
  Resp.:  { "ok": true, "links": { "<numero>": "https://…/presupuesto/<token>" } }
*/

const Presupuesto = z.object({
  numero: z.string().regex(NUMERO_PRESUPUESTO),
  mail: z.string().trim().max(200).pipe(z.email()),
});

const Cuerpo = z.object({
  automatizacion_id: z.uuid(),
  presupuestos: z
    .string()
    .max(100_000)
    .transform((texto, ctx) => {
      try {
        return JSON.parse(texto) as unknown;
      } catch {
        ctx.addIssue({ code: "custom", message: "presupuestos no es JSON" });
        return z.NEVER;
      }
    })
    .pipe(z.array(Presupuesto).max(100)),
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

  const { data: automatizacion } = await supabaseAdmin()
    .from("automatizaciones_activas")
    .select("id, tipo")
    .eq("id", datos.data.automatizacion_id)
    .maybeSingle();
  if (!automatizacion || automatizacion.tipo !== "presupuestos") {
    return Response.json({ ok: false, error: "No existe esa automatización" }, { status: 404 });
  }

  const links = Object.fromEntries(
    datos.data.presupuestos.map((p) => [p.numero, linkPresupuesto(automatizacion.id, p.numero, p.mail)]),
  );
  return Response.json({ ok: true, links });
}
