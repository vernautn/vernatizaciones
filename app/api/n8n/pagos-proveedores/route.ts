import { z } from "zod";
import { secretoValido } from "@/lib/n8n/secreto";
import { linkPagos, rolValido } from "@/lib/pagos-proveedores/servidor";
import { supabaseAdmin } from "@/lib/supabase/admin";

/*
  «Pagos a proveedores» pide acá los links que van en los avisos: uno por
  persona, firmado con el secreto de la web (n8n no puede firmar). Solo arma
  links para los mails que están en la configuración con ese rol. No guarda nada.

  POST /api/n8n/pagos-proveedores
  Header: x-vz-secreto: <N8N_CALLBACK_SECRET>
  Body:   { "automatizacion_id": "<uuid>", "personas": "<JSON: [{ mail, rol: 'a' | 'p' | 'ap' }]>" }
  Resp.:  { "ok": true, "links": { "<mail>": "https://…/pagos/<token>" } }
*/

const Persona = z.object({
  mail: z.string().trim().toLowerCase().max(200).pipe(z.email()),
  rol: z.enum(["a", "p", "ap"]),
});

const Cuerpo = z.object({
  automatizacion_id: z.uuid(),
  personas: z
    .string()
    .max(20_000)
    .transform((texto, ctx) => {
      try {
        return JSON.parse(texto) as unknown;
      } catch {
        ctx.addIssue({ code: "custom", message: "personas no es JSON" });
        return z.NEVER;
      }
    })
    .pipe(z.array(Persona).max(50)),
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
    .select("id, tipo, config")
    .eq("id", datos.data.automatizacion_id)
    .maybeSingle();
  if (!automatizacion || automatizacion.tipo !== "pagos-proveedores") {
    return Response.json({ ok: false, error: "No existe esa automatización" }, { status: 404 });
  }
  const config = automatizacion.config as Record<string, unknown> | null;
  const links: Record<string, string> = {};
  for (const p of datos.data.personas) {
    if (rolValido(config, p.mail, p.rol)) links[p.mail] = linkPagos(automatizacion.id, p.rol, p.mail);
  }
  return Response.json({ ok: true, links });
}
