import "server-only";
import { z } from "zod";
import { obtenerAutomatizacion } from "@/lib/catalogo";
import { anotarActividad } from "@/lib/datos/actividad";
import { mailCuentaVencida } from "@/lib/mail/cuenta-vencida";
import { enviarMail } from "@/lib/mail/enviar";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { n8n } from "./cliente";
import { cuentaVencida, detalleDeError, NOMBRE_CUENTA } from "./errores";
import { seEjecutaAMano } from "./motor";
import { plantillaDe } from "./plantillas";
import { decidirReintento, esPasajero, nodoDeLaWeb, registrosSinAnotar, type NodoN8n } from "./recuperacion";

/*
  Anota en el Historial lo que pasó en una ejecución de n8n. Lo usan
  /api/n8n/ejecuciones (cuando n8n avisa) y el mantenimiento (cuando recupera
  lo que n8n no pudo avisar porque la web no respondía).

  clave: lo que se procesó (un mail de Facturas, un pago de Mercado Pago) y no
  se vuelve a procesar (ver /api/n8n/nuevos). claves: varias juntas, separadas
  por comas (por ejemplo, los clientes que se saludaron en una vuelta).

  Las automatizaciones que revisan cada pocos minutos (Facturas) repetirían el
  mismo error en cada vuelta: si el último registro es ese mismo error y es de
  las últimas 24 horas, se le actualiza la fecha en lugar de sumar otro.

  Si el error dice que Google, Mercado Pago o Mercado Libre dejaron de dar
  permiso, o n8n avisa con cuenta_vencida que Meta rechazó el de WhatsApp,
  Instagram o Facebook, la conexión queda marcada (conexiones.vencida_el), el
  panel avisa que hay que volver a conectarla y se les manda un mail a las
  personas de la empresa (una sola vez, por Resend: lib/mail).

  Reintentos: si una automatización que corre por día, semana o mes falla
  por un problema pasajero (Google caído, sin red), se programa otra vuelta
  (reintento_el, la corre el mantenimiento). Solo si la que falló corrió por
  horario o ya era un reintento: una prueba a mano no se repite sola.

  Si lo que falló es un paso que le habla a la web, el problema fue nuestro
  (la web estaba apagada o con errores), no de la empresa: no se anota como
  error suyo. Si era «Registrar en el historial», se recupera lo que quería
  anotar desde los datos de la ejecución en n8n.
*/

export const CuerpoRegistro = z
  .object({
    automatizacion_id: z.uuid().optional(),
    n8n_workflow_id: z.string().trim().min(1).max(100).optional(),
    resultado: z.enum(["ok", "error"]),
    detalle: z.string().trim().max(2000).default(""),
    paso: z.string().trim().max(200).optional(),
    error: z.string().max(5000).optional(),
    /** Cómo arrancó la ejecución que falló ("trigger": por horario). Lo manda el workflow de errores. */
    modo: z.string().trim().max(30).optional(),
    /** Una cuenta de Meta cuyo permiso dejó de valer (Meta respondió 190). Lo manda el nodo que arma el detalle. */
    cuenta_vencida: z.preprocess(
      (v) => (v === "" || v === null ? undefined : v),
      z.enum(["whatsapp", "instagram", "messenger"]).optional(),
    ),
    n8n_ejecucion_id: z.coerce.string().max(100).optional(),
    clave: z.string().trim().max(100).optional(),
    claves: z
      .string()
      .max(20_000)
      .optional()
      .transform((t) => (t ?? "").split(",").map((c) => c.trim()).filter(Boolean))
      .pipe(z.array(z.string().regex(/^[A-Za-z0-9_-]{1,100}$/)).max(500)),
  })
  .refine((c) => c.automatizacion_id || c.n8n_workflow_id, {
    message: "Falta automatizacion_id o n8n_workflow_id",
  });

export type DatosRegistro = z.output<typeof CuerpoRegistro>;

export type ResultadoRegistro =
  | { ok: true; id: string | null; recuperados?: number }
  | { ok: false; estado: number; error: string };

interface Automatizacion {
  id: string;
  empresa_id: string;
  tipo: string;
  reintentos_seguidos: number;
}

const UN_DIA = 24 * 60 * 60 * 1000;

/** Lo que se suma al detalle cuando queda programado un reintento. */
export const AVISO_REINTENTO = " Lo vamos a volver a intentar solos en un rato.";
/** Lo que lo reemplaza si al final no se reintenta porque ya se había hecho una parte. */
export const SIN_REINTENTO =
  " No lo volvimos a intentar solos porque ya se había hecho una parte: revisá qué quedó hecho antes de volver a correrla.";

/** Qué hacer con los reintentos después de esta ejecución. */
function planDeReintento(a: Automatizacion, d: { modo?: string; pasajero: boolean; inmediato?: boolean }) {
  const espera = decidirReintento({
    frecuencia: obtenerAutomatizacion(a.tipo)?.frecuencia,
    aMano: seEjecutaAMano(a.tipo),
    hechos: a.reintentos_seguidos ?? 0,
    modo: d.modo,
    pasajero: d.pasajero,
  });
  if (espera === null) {
    return { programado: false, cambios: { reintento_el: null, reintentos_seguidos: 0 } };
  }
  const cuando = new Date(Date.now() + (d.inmediato ? 0 : espera)).toISOString();
  return { programado: true, cambios: { reintento_el: cuando } };
}

/** Si el paso que falló le habla a la web (según la plantilla de la automatización). */
function pasoDeLaWeb(tipo: string, paso: string) {
  const auto = obtenerAutomatizacion(tipo);
  const plantilla = auto && plantillaDe(auto);
  const nodo = (plantilla?.nodes as NodoN8n[] | undefined)?.find((n) => n.name === paso);
  return nodoDeLaWeb(nodo);
}

export async function anotarEjecucion(datos: DatosRegistro): Promise<ResultadoRegistro> {
  const consulta = supabaseAdmin()
    .from("automatizaciones_activas")
    .select("id, empresa_id, tipo, reintentos_seguidos");
  const { data: automatizacion } = await (datos.automatizacion_id
    ? consulta.eq("id", datos.automatizacion_id)
    : consulta.eq("n8n_workflow_id", datos.n8n_workflow_id!)
  ).maybeSingle();
  if (!automatizacion) return { ok: false, estado: 404, error: "No existe esa automatización" };

  if (datos.resultado === "error" && datos.paso) {
    const deLaWeb = pasoDeLaWeb(automatizacion.tipo, datos.paso);
    if (deLaWeb) return atenderFallaDeLaWeb(automatizacion, datos, deLaWeb);
  }
  return guardar(automatizacion, datos);
}

async function atenderFallaDeLaWeb(
  automatizacion: Automatizacion,
  datos: DatosRegistro,
  nodo: "registro" | "web",
): Promise<ResultadoRegistro> {
  const admin = supabaseAdmin();

  if (nodo === "web") {
    // Falló antes de hacer lo suyo (por ejemplo, al consultar qué era nuevo):
    // no hay nada que anotar; si corre por día, semana o mes, se vuelve a correr.
    const plan = planDeReintento(automatizacion, { modo: datos.modo, pasajero: true, inmediato: true });
    await admin
      .from("automatizaciones_activas")
      .update({ ultima_vuelta_el: new Date().toISOString(), ultima_vuelta_ok: false, ...plan.cambios })
      .eq("id", automatizacion.id);
    console.warn(`«${automatizacion.tipo}» no pudo hablar con la web en «${datos.paso}»`, datos.error);
    return { ok: true, id: null };
  }

  // Falló «Registrar en el historial»: se arma lo que quería anotar.
  let cuerpos: Record<string, string>[] | null = null;
  if (datos.n8n_ejecucion_id) {
    try {
      const original = await n8n.ejecucionConDatos(datos.n8n_ejecucion_id);
      cuerpos = original && registrosSinAnotar(original, datos.paso!);
    } catch (e) {
      console.error("leer la ejecución para recuperar el registro", e);
      return { ok: false, estado: 503, error: "No se pudo leer la ejecución en n8n" };
    }
  }
  if (!cuerpos) {
    return guardar(automatizacion, {
      ...datos,
      paso: undefined,
      error: undefined,
      detalle:
        "La automatización corrió, pero no pudimos anotar qué hizo. Revisá que se haya hecho (por ejemplo, en tu planilla).",
    });
  }

  let id: string | null = null;
  for (const cuerpo of cuerpos) {
    const registro = CuerpoRegistro.safeParse(cuerpo);
    if (!registro.success || registro.data.automatizacion_id !== automatizacion.id) {
      console.error("registro recuperado inválido", cuerpo);
      continue;
    }
    const r = await guardar(automatizacion, registro.data);
    if (!r.ok) return r;
    id = r.id;
  }
  return { ok: true, id, recuperados: cuerpos.length };
}

async function guardar(automatizacion: Automatizacion, datos: DatosRegistro): Promise<ResultadoRegistro> {
  const admin = supabaseAdmin();
  const fecha = new Date().toISOString();
  const fallo = datos.resultado === "error" && Boolean(datos.paso);

  const plan =
    datos.resultado === "ok"
      ? { programado: false, cambios: { reintento_el: null, reintentos_seguidos: 0 } }
      : planDeReintento(automatizacion, { modo: datos.modo, pasajero: fallo && esPasajero(datos.error ?? "") });

  let detalle = fallo
    ? detalleDeError(automatizacion.tipo, datos.paso!, datos.error ?? "")
    : datos.detalle;
  if (plan.programado && !/volv(er|emos) a intentar/i.test(detalle)) {
    detalle += AVISO_REINTENTO;
  }
  const n8nEjecucionId = datos.n8n_ejecucion_id || null;

  const vistos = [...new Set([datos.clave, ...datos.claves].filter((c): c is string => Boolean(c)))];
  if (vistos.length > 0) {
    const { error } = await admin
      .from("elementos_vistos")
      .upsert(
        vistos.map((clave) => ({ automatizacion_id: automatizacion.id, clave })),
        { ignoreDuplicates: true },
      );
    if (error) console.error("marcar como visto", error);
  }

  let id: string | null = null;
  if (datos.resultado === "error") {
    const { data: ultima } = await admin
      .from("ejecuciones")
      .select("id, resultado, detalle, fecha")
      .eq("automatizacion_id", automatizacion.id)
      .order("fecha", { ascending: false })
      .limit(1)
      .maybeSingle();
    const repetido =
      ultima?.resultado === "error" &&
      ultima.detalle === detalle &&
      Date.now() - Date.parse(ultima.fecha) < UN_DIA;
    if (repetido) {
      await admin.from("ejecuciones").update({ fecha, n8n_ejecucion_id: n8nEjecucionId }).eq("id", ultima.id);
      id = ultima.id;
    }
  }

  if (!id) {
    const { data: ejecucion, error } = await admin
      .from("ejecuciones")
      .insert({
        automatizacion_id: automatizacion.id,
        empresa_id: automatizacion.empresa_id,
        fecha,
        resultado: datos.resultado,
        detalle,
        n8n_ejecucion_id: n8nEjecucionId,
      })
      .select("id")
      .single();
    if (error) {
      console.error("registrar ejecución", error);
      return { ok: false, estado: 500, error: "No se pudo guardar" };
    }
    id = ejecucion.id;
  }

  await admin
    .from("automatizaciones_activas")
    .update({ ultima_ejecucion_el: fecha, ultima_vuelta_el: fecha, ultima_vuelta_ok: !fallo, ...plan.cambios })
    .eq("id", automatizacion.id);

  const vencida = datos.resultado === "error" ? (cuentaVencida(datos.error ?? "") ?? datos.cuenta_vencida ?? null) : null;
  if (vencida) {
    const { data: marcada, error } = await admin
      .from("conexiones")
      .update({ vencida_el: fecha })
      .eq("empresa_id", automatizacion.empresa_id)
      .eq("proveedor", vencida)
      .is("vencida_el", null)
      .select("proveedor");
    if (error) console.error("marcar conexión vencida", error);
    // Se anota una sola vez, cuando se detecta (no en cada falla siguiente).
    if (marcada?.length) {
      await avisarPorMail(automatizacion.empresa_id, vencida);
      await anotarActividad(
        { empresaId: automatizacion.empresa_id },
        "vencio",
        vencida === "whatsapp" || vencida === "instagram" || vencida === "messenger"
          ? `Meta dejó de aceptar el permiso de ${NOMBRE_CUENTA[vencida]}: hay que volver a conectar la cuenta.`
          : `${NOMBRE_CUENTA[vencida]} dejó de darnos permiso: hay que volver a conectar la cuenta.`,
      );
    }
  }

  return { ok: true, id };
}

/** Les avisa por mail a las personas de la empresa que una cuenta se desconectó. */
async function avisarPorMail(empresaId: string, cuenta: keyof typeof NOMBRE_CUENTA) {
  const admin = supabaseAdmin();
  const [{ data: empresa }, { data: perfiles }] = await Promise.all([
    admin.from("empresas").select("nombre").eq("id", empresaId).maybeSingle(),
    admin.from("perfiles").select("id").eq("empresa_id", empresaId),
  ]);
  const mails: string[] = [];
  for (const perfil of perfiles ?? []) {
    const { data } = await admin.auth.admin.getUserById(perfil.id);
    if (data.user?.email) mails.push(data.user.email);
  }
  if (!mails.length) return;
  const mail = mailCuentaVencida({
    cuenta: NOMBRE_CUENTA[cuenta],
    esMeta: cuenta === "whatsapp" || cuenta === "instagram" || cuenta === "messenger",
    empresa: empresa?.nombre || "tu empresa",
    urlApp: (process.env.NEXT_PUBLIC_URL_APP || "https://vernatizaciones.com").replace(/\/+$/, ""),
  });
  if (!(await enviarMail(mails, mail))) console.warn(`No se pudo avisar por mail que se desconectó ${cuenta} (empresa ${empresaId})`);
}
