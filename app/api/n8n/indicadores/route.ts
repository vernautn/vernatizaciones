import { z } from "zod";
import { secretoValido } from "@/lib/n8n/secreto";
import { supabaseAdmin } from "@/lib/supabase/admin";

/*
  «Indicadores del negocio» guarda acá los números que calculó con las
  planillas de la empresa, para la pantalla «Indicadores». Una fila por día
  (si se calcula dos veces el mismo día, queda la última).

  POST /api/n8n/indicadores
  Header: x-vz-secreto: <N8N_CALLBACK_SECRET>
  Body:   { "automatizacion_id": "<uuid>", "datos": "<JSON: ver lib/indicadores/tipos.ts>" }
  Resp.:  { "ok": true }
*/

const monto = z.number().finite().min(-1e13).max(1e13);
const montoONull = monto.nullable();
const pct = z.number().finite().min(-1e6).max(1e6).nullable();
const entero = z.number().int().min(0).max(1e7);
const FECHA = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const MES = z.string().regex(/^\d{4}-\d{2}$/);

const Datos = z.object({
  version: z.literal(1),
  corte: FECHA,
  mes: z.object({
    clave: MES,
    ventas: monto,
    cantidad: entero,
    ticket: montoONull,
    dia: z.number().int().min(1).max(31),
    dias: z.number().int().min(28).max(31),
    anteriorMismaAltura: monto,
    anteriorCompleto: monto,
    variacion: pct,
    proyeccion: montoONull,
  }),
  objetivo: z.object({ monto, avance: pct, ritmo: pct, falta: monto, porDia: montoONull }).nullable(),
  ayer: z.object({ fecha: FECHA, ventas: monto, cantidad: entero, habitual: montoONull, anomalia: z.enum(["", "baja", "alta"]) }),
  porDia: z.array(z.object({ fecha: FECHA, ventas: monto })).max(31),
  porMes: z.array(z.object({ mes: MES, ventas: monto, gastos: montoONull })).max(12),
  resultado: z
    .object({ gastos: montoONull, resultado: montoONull, margen: pct, costoVendido: montoONull, gananciaBruta: montoONull, cobertura: pct })
    .nullable(),
  clientes: z.object({
    identificadas: pct,
    activos: entero,
    nuevos: entero,
    recurrentes: entero,
    retencion: pct,
    baseRetencion: entero,
    recompra: pct,
    top: z.array(z.object({ nombre: z.string().max(60), ventas: monto, compras: entero, margen: montoONull })).max(10),
  }),
});

const Cuerpo = z.object({
  automatizacion_id: z.uuid(),
  datos: z
    .string()
    .max(100_000)
    .transform((texto, ctx) => {
      try {
        return JSON.parse(texto) as unknown;
      } catch {
        ctx.addIssue({ code: "custom", message: "datos no es JSON" });
        return z.NEVER;
      }
    })
    .pipe(Datos),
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

  const supabase = supabaseAdmin();
  const { data: automatizacion } = await supabase
    .from("automatizaciones_activas")
    .select("id, tipo, empresa_id")
    .eq("id", datos.data.automatizacion_id)
    .maybeSingle();
  if (!automatizacion || automatizacion.tipo !== "indicadores") {
    return Response.json({ ok: false, error: "No existe esa automatización" }, { status: 404 });
  }

  const { error } = await supabase.from("indicadores").upsert(
    {
      empresa_id: automatizacion.empresa_id,
      automatizacion_id: automatizacion.id,
      fecha: datos.data.datos.corte,
      datos: datos.data.datos,
      creado_el: new Date().toISOString(),
    },
    { onConflict: "automatizacion_id,fecha" },
  );
  if (error) {
    console.error("indicadores (guardar)", error);
    return Response.json({ ok: false, error: "No se pudo guardar" }, { status: 500 });
  }
  return Response.json({ ok: true });
}
