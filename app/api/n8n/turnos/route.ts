import { z } from "zod";
import { idDePlanilla } from "@/lib/catalogo/validacion";
import { secretoValido } from "@/lib/n8n/secreto";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { linkReservas, linkTurno } from "@/lib/turnos/links";

/*
  Los links de los turnos para los mails de «Recordatorio de turnos» y
  «Servicios periódicos»: el de cada turno (confirmar, cambiar o cancelar) y
  el de la página de reservas. Los firma la web (n8n no tiene el secreto). Solo
  si la empresa tiene «Reserva de turnos» funcionando con la misma planilla de
  turnos: si no, no hay links (los mails salen sin ese renglón).

  POST /api/n8n/turnos
  Header: x-vz-secreto: <N8N_CALLBACK_SECRET>
  Body:   { "automatizacion_id": "<uuid>", "turnos": "[{ \"fecha\", \"hora\", \"mail\" }]" }
  Resp.:  { "ok": true, "links": ["…" o ""], "reservas": "…" o "" }
*/

const Turno = z.object({
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  hora: z.string().regex(/^\d{2}:\d{2}$/),
  mail: z.string().trim().max(200),
});
const Cuerpo = z.object({
  automatizacion_id: z.uuid(),
  // n8n lo manda como texto (JSON.stringify).
  turnos: z.preprocess((v) => {
    if (typeof v !== "string") return v ?? [];
    try {
      return JSON.parse(v);
    } catch {
      return null;
    }
  }, z.array(z.unknown()).max(500)),
});

const USAN_LINKS = ["recordatorio-turnos", "servicios-periodicos"];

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
    return Response.json({ ok: false, error: "Datos inválidos" }, { status: 400 });
  }

  const admin = supabaseAdmin();
  const { data: automatizacion } = await admin
    .from("automatizaciones_activas")
    .select("empresa_id, tipo, config")
    .eq("id", datos.data.automatizacion_id)
    .maybeSingle();
  if (!automatizacion || !USAN_LINKS.includes(automatizacion.tipo)) {
    return Response.json({ ok: false, error: "No encontrada" }, { status: 404 });
  }

  // La «Reserva de turnos» de la empresa, si está funcionando con la misma planilla.
  const { data: reserva } = await admin
    .from("automatizaciones_activas")
    .select("id, estado, config, token_formulario, n8n_workflow_id")
    .eq("empresa_id", automatizacion.empresa_id)
    .eq("tipo", "reserva-turnos")
    .neq("estado", "eliminada")
    .maybeSingle();
  const planilla = (c: unknown) => idDePlanilla(String((c as Record<string, unknown> | null)?.planillaTurnos ?? ""));
  const usable =
    reserva?.estado === "activa" &&
    Boolean(reserva.n8n_workflow_id && reserva.token_formulario) &&
    planilla(reserva.config) !== null &&
    planilla(reserva.config) === planilla(automatizacion.config);

  const links = datos.data.turnos.map((t) => {
    const turno = Turno.safeParse(t);
    return usable && turno.success && turno.data.mail
      ? linkTurno(reserva!.id, turno.data.fecha, turno.data.hora, turno.data.mail)
      : "";
  });
  return Response.json({ ok: true, links, reservas: usable ? linkReservas(reserva!.token_formulario!) : "" });
}
