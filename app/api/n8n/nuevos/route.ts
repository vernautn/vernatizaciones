import { z } from "zod";
import { recuperarSinAnotar } from "@/lib/n8n/mantenimiento";
import { secretoValido } from "@/lib/n8n/secreto";
import { supabaseAdmin } from "@/lib/supabase/admin";

/*
  Las automatizaciones que revisan algo cada pocos minutos (los mails de
  Facturas, los pagos de Mercado Pago) mandan las claves de lo que
  encontraron y este endpoint devuelve las que todavía no procesaron, en el
  mismo orden. Algo queda procesado cuando su resultado llega a
  /api/n8n/ejecuciones con «clave».

  POST /api/n8n/nuevos
  Header: x-vz-secreto: <N8N_CALLBACK_SECRET>
  Body:   { "automatizacion_id": "<uuid>", "claves": "id1,id2,id3" }
  Resp.:  { "nuevas": ["id2", "id3"] }

  Antes de contestar se recupera lo que pudo haber quedado sin anotar (por
  ejemplo, un pago que se cargó justo cuando la web se apagó): si no, se
  procesaría dos veces. Se revisa a lo sumo una vez por minuto y sin demorar
  la respuesta más de 10 segundos.
*/

const REVISAR_CADA = 60_000;

const Cuerpo = z.object({
  automatizacion_id: z.uuid(),
  claves: z
    .string()
    .max(20_000)
    .transform((texto) => texto.split(",").map((clave) => clave.trim()).filter(Boolean))
    .pipe(z.array(z.string().regex(/^[A-Za-z0-9_-]{1,100}$/)).max(500)),
});

/** De a tantas por consulta, para no pasarse del largo de la URL. */
const POR_CONSULTA = 150;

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
    return Response.json(
      { ok: false, error: "Datos inválidos", detalle: z.treeifyError(datos.error) },
      { status: 400 },
    );
  }
  const { automatizacion_id, claves } = datos.data;
  if (claves.length === 0) return Response.json({ ok: true, nuevas: [] });

  await Promise.race([
    recuperarSinAnotar({ siPasaron: REVISAR_CADA }).catch((e) => console.error("nuevos: recuperar", e)),
    new Promise((listo) => setTimeout(listo, 10_000)),
  ]);

  const unicas = [...new Set(claves)];
  const yaVistos = new Set<string>();
  for (let i = 0; i < unicas.length; i += POR_CONSULTA) {
    const { data: vistos, error } = await supabaseAdmin()
      .from("elementos_vistos")
      .select("clave")
      .eq("automatizacion_id", automatizacion_id)
      .in("clave", unicas.slice(i, i + POR_CONSULTA));
    if (error) {
      console.error("nuevos", error);
      return Response.json({ ok: false, error: "No se pudo consultar" }, { status: 500 });
    }
    for (const v of vistos ?? []) yaVistos.add(v.clave);
  }

  return Response.json({ ok: true, nuevas: unicas.filter((clave) => !yaVistos.has(clave)) });
}
