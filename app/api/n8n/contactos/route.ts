import { z } from "zod";
import { secretoValido } from "@/lib/n8n/secreto";
import { supabaseAdmin } from "@/lib/supabase/admin";

/*
  La «Lista de clientes al día» suma a quienes le escribieron a la empresa por
  WhatsApp o Instagram (los mensajes que llegan por /api/meta/webhook). Este
  endpoint le devuelve un contacto por canal y persona, con su nombre (si lo
  hay) y la fecha del primer y del último mensaje. Solo para esa automatización.

  POST /api/n8n/contactos
  Header: x-vz-secreto: <N8N_CALLBACK_SECRET>
  Body:   { "automatizacion_id": "<uuid>" }
  Resp.:  { "contactos": [{ "canal", "contacto", "nombre", "primero", "ultimo", "mensajes" }] }
*/

const Cuerpo = z.object({ automatizacion_id: z.uuid() });

/** De a tantos mensajes por consulta (el máximo de Supabase), y hasta cuántos en total. */
const POR_CONSULTA = 1000;
const MAXIMO = 20_000;

interface Contacto {
  canal: string;
  contacto: string;
  nombre: string;
  primero: string;
  ultimo: string;
  mensajes: number;
}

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
    .select("empresa_id, tipo")
    .eq("id", datos.data.automatizacion_id)
    .maybeSingle();
  if (!automatizacion || automatizacion.tipo !== "lista-clientes") {
    return Response.json({ ok: false, error: "No encontrada" }, { status: 404 });
  }

  // Del más nuevo al más viejo: el primer nombre que aparece es el más reciente.
  const porContacto = new Map<string, Contacto>();
  for (let desde = 0; desde < MAXIMO; desde += POR_CONSULTA) {
    const { data: mensajes, error } = await admin
      .from("mensajes")
      .select("canal, contacto, nombre, fecha")
      .eq("empresa_id", automatizacion.empresa_id)
      .eq("direccion", "entrante")
      .order("fecha", { ascending: false })
      .range(desde, desde + POR_CONSULTA - 1);
    if (error) {
      console.error("contactos", error);
      return Response.json({ ok: false, error: "No se pudo consultar" }, { status: 500 });
    }
    for (const m of mensajes ?? []) {
      const clave = `${m.canal}:${m.contacto}`;
      const c = porContacto.get(clave);
      if (c) {
        c.primero = m.fecha;
        c.mensajes++;
        if (!c.nombre && m.nombre) c.nombre = m.nombre;
      } else {
        porContacto.set(clave, {
          canal: m.canal,
          contacto: m.contacto,
          nombre: m.nombre ?? "",
          primero: m.fecha,
          ultimo: m.fecha,
          mensajes: 1,
        });
      }
    }
    if ((mensajes ?? []).length < POR_CONSULTA) break;
  }

  return Response.json({ ok: true, contactos: [...porContacto.values()] });
}
