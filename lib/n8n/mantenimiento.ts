import "server-only";
import { obtenerAutomatizacion } from "@/lib/catalogo";
import { anotarActividad } from "@/lib/datos/actividad";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { Json } from "@/lib/supabase/tipos-db";
import { n8n, type EjecucionN8n } from "./cliente";
import { ejecutarAhora, motorConfigurado, seEjecutaAMano, workflowDeErrores } from "./motor";
import { AVISO_REINTENTO, CuerpoRegistro, SIN_REINTENTO, anotarEjecucion } from "./registro";
import { MAX_REINTENTOS, avisoDeError, esperaDelEvento, hizoCambios } from "./recuperacion";

/*
  Mantenimiento automático. El workflow compartido «vernatizaciones ·
  mantenimiento» de n8n llama a /api/n8n/mantenimiento cada 5 minutos, y eso
  corre, en orden:

  1. Lo que quedó sin anotar: si la web no respondía cuando n8n quiso avisar
     (estaba apagada, o la base no andaba), falló también el workflow de
     errores. Sus ejecuciones fallidas tienen el aviso completo: se anota lo
     que se perdió, y si lo que no llegó fue «Registrar en el historial», se
     arma desde los datos de la ejecución (con sus claves, para que no se
     procese dos veces un pago o un mail).
  2. Las últimas vueltas: cuándo corrió por última vez cada automatización en
     n8n y si terminó bien, aunque no haya anotado nada (las que revisan cada
     pocos minutos solo anotan cuando encuentran algo). El monitor del panel
     las usa para avisar si una está atrasada.
  3. Los reintentos programados (lib/n8n/registro.ts): se vuelve a correr la
     automatización solo si en la vuelta que falló no se llegó a mandar ni a
     escribir nada (si no, se repetiría un mail o una fila).
  4. Lo que quedó esperando (eventos_pendientes): los contactos del formulario
     y los mensajes que llegaron cuando n8n no respondía se le vuelven a
     mandar. Si pasa demasiado tiempo, se descartan y la empresa lo ve en el
     Historial para ocuparse ella.

  Hasta dónde se revisó queda en la tabla «mantenimiento». La primera vez se
  arranca desde ese momento (no se recupera lo viejo).
*/

const MARCA_ERRORES = "errores.ultima_ejecucion";
const MARCA_VUELTAS = "vueltas.ultima_ejecucion";

const MINUTO = 60_000;
const UN_DIA = 24 * 60 * MINUTO;

/** Cuánto puede esperar cada cosa antes de descartarla. */
const VIDA_DEL_EVENTO: Record<string, number> = {
  formulario: 7 * UN_DIA,
  // Pasado un día, una respuesta automática ya no sirve (y WhatsApp limita a 24 h).
  whatsapp: UN_DIA,
  instagram: UN_DIA,
  messenger: UN_DIA,
};

const terminada = (e: EjecucionN8n) => !["new", "running", "waiting"].includes(e.status);
const masNueva = (a: string, b: string) => Number(a) > Number(b);

async function leerMarca(clave: string) {
  const { data } = await supabaseAdmin().from("mantenimiento").select("valor").eq("clave", clave).maybeSingle();
  return data?.valor ?? null;
}

async function guardarMarca(clave: string, valor: string) {
  const { error } = await supabaseAdmin()
    .from("mantenimiento")
    .upsert({ clave, valor, actualizado_el: new Date().toISOString() });
  if (error) throw new Error(`No se pudo guardar la marca ${clave}: ${error.message}`);
}

/**
 * Las ejecuciones posteriores a `desde`, de la más nueva a la más vieja. Sin
 * `desde`, solo la primera página.
 */
async function ejecucionesDesde(filtro: { workflowId?: string; desde: string | null; paginas: number; limite: number }) {
  const lista: EjecucionN8n[] = [];
  let cursor: string | undefined;
  for (let pagina = 0; pagina < filtro.paginas; pagina++) {
    const { data, nextCursor } = await n8n.listarEjecuciones({ workflowId: filtro.workflowId, limite: filtro.limite, cursor });
    for (const e of data) {
      if (filtro.desde && !masNueva(e.id, filtro.desde)) return lista;
      lista.push(e);
    }
    if (!filtro.desde || !nextCursor) break;
    cursor = nextCursor;
  }
  return lista;
}

/* ---------- 1. Lo que quedó sin anotar ---------- */

async function recuperar() {
  const workflowId = await workflowDeErrores();
  const desde = await leerMarca(MARCA_ERRORES);
  const nuevas = await ejecucionesDesde({ workflowId, desde, paginas: 20, limite: 250 });
  if (desde === null) {
    await guardarMarca(MARCA_ERRORES, nuevas[0]?.id ?? "0");
    return { recuperadas: 0, completo: true };
  }

  let recuperadas = 0;
  // De la más vieja a la más nueva, de a 100 por vuelta.
  for (const e of nuevas.reverse().slice(0, 100)) {
    if (!terminada(e)) {
      // Puede estar todavía intentando avisar: se espera, salvo que esté colgada.
      if (Date.now() - Date.parse(e.startedAt) < 15 * MINUTO) return { recuperadas, completo: false };
    } else if (e.status !== "success") {
      const completa = await n8n.ejecucionConDatos(e.id);
      const aviso = completa && avisoDeError(completa);
      const cuerpo =
        aviso &&
        CuerpoRegistro.safeParse({
          n8n_workflow_id: aviso.workflowId,
          resultado: "error",
          paso: aviso.paso,
          error: aviso.error,
          modo: aviso.modo,
          n8n_ejecucion_id: aviso.ejecucionId,
        });
      if (cuerpo?.success) {
        const r = await anotarEjecucion(cuerpo.data);
        // Si la base o n8n no responden, se vuelve a intentar en la próxima vuelta.
        if (!r.ok && r.estado >= 500) return { recuperadas, completo: false };
        if (r.ok) recuperadas++;
      }
    }
    await guardarMarca(MARCA_ERRORES, e.id);
  }
  return { recuperadas, completo: nuevas.length <= 100 };
}

let recuperando: Promise<{ recuperadas: number; completo: boolean }> | null = null;
let recuperadoEl = 0;

/**
 * Recupera lo que quedó sin anotar. Con `siPasaron`, solo si desde la última
 * revisión completa pasó ese tiempo (lo usa /api/n8n/nuevos, que tiene que
 * saber qué ya se procesó antes de contestar).
 */
export function recuperarSinAnotar(opciones?: { siPasaron?: number }) {
  if (recuperando) return recuperando;
  if (opciones?.siPasaron && Date.now() - recuperadoEl < opciones.siPasaron) {
    return Promise.resolve({ recuperadas: 0, completo: true });
  }
  recuperando = recuperar()
    .then((r) => {
      if (r.completo) recuperadoEl = Date.now();
      return r;
    })
    .finally(() => {
      recuperando = null;
    });
  return recuperando;
}

/* ---------- 2. Las últimas vueltas ---------- */

async function ultimasVueltas() {
  const admin = supabaseAdmin();
  const desde = await leerMarca(MARCA_VUELTAS);
  const nuevas = await ejecucionesDesde({ desde, paginas: 8, limite: 250 });
  if (nuevas.length === 0) return 0;

  const ultimaDe = new Map<string, EjecucionN8n>();
  for (const e of nuevas) if (terminada(e) && !ultimaDe.has(e.workflowId)) ultimaDe.set(e.workflowId, e);

  let actualizadas = 0;
  if (ultimaDe.size > 0) {
    const { data: automatizaciones, error } = await admin
      .from("automatizaciones_activas")
      .select("id, n8n_workflow_id, ultima_vuelta_el")
      .in("n8n_workflow_id", [...ultimaDe.keys()]);
    if (error) throw new Error(`No se pudieron leer las automatizaciones: ${error.message}`);
    for (const a of automatizaciones ?? []) {
      const e = ultimaDe.get(a.n8n_workflow_id!)!;
      const fecha = e.stoppedAt ?? e.startedAt;
      if (a.ultima_vuelta_el && Date.parse(a.ultima_vuelta_el) >= Date.parse(fecha)) continue;
      const ok = e.status === "success";
      await admin
        .from("automatizaciones_activas")
        // Si anduvo bien, ya no hace falta el reintento.
        .update({ ultima_vuelta_el: fecha, ultima_vuelta_ok: ok, ...(ok ? { reintento_el: null, reintentos_seguidos: 0 } : {}) })
        .eq("id", a.id);
      actualizadas++;
    }
  }
  await guardarMarca(MARCA_VUELTAS, nuevas[0].id);
  return actualizadas;
}

/* ---------- 3. Reintentos ---------- */

async function reintentos() {
  const admin = supabaseAdmin();
  const { data: pendientes } = await admin
    .from("automatizaciones_activas")
    .select("id, empresa_id, tipo, estado, n8n_workflow_id, reintentos_seguidos")
    .not("reintento_el", "is", null)
    .lte("reintento_el", new Date().toISOString())
    .limit(10);

  let hechos = 0;
  for (const a of pendientes ?? []) {
    const cancelar = () =>
      admin.from("automatizaciones_activas").update({ reintento_el: null, reintentos_seguidos: 0 }).eq("id", a.id);
    if (a.estado !== "activa" || !a.n8n_workflow_id || !seEjecutaAMano(a.tipo)) {
      await cancelar();
      continue;
    }

    // La última vuelta en n8n es la que falló (si después anduvo bien, ya no hace falta).
    const [ultima] = (await n8n.ejecuciones(a.n8n_workflow_id, 1)).data;
    if (!ultima || ultima.status === "success") {
      await cancelar();
      continue;
    }
    if (!terminada(ultima)) continue;

    const completa = await n8n.ejecucionConDatos(ultima.id);
    if (!completa || hizoCambios(completa)) {
      // Ya había mandado o escrito algo: repetirla duplicaría. Se le dice a la empresa.
      await cancelar();
      const { data: registro } = await admin
        .from("ejecuciones")
        .select("id, detalle")
        .eq("automatizacion_id", a.id)
        .order("fecha", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (registro?.detalle.endsWith(AVISO_REINTENTO)) {
        await admin
          .from("ejecuciones")
          .update({ detalle: registro.detalle.slice(0, -AVISO_REINTENTO.length) + SIN_REINTENTO })
          .eq("id", registro.id);
      }
      continue;
    }

    const intento = (a.reintentos_seguidos ?? 0) + 1;
    await admin.from("automatizaciones_activas").update({ reintento_el: null, reintentos_seguidos: intento }).eq("id", a.id);
    try {
      await ejecutarAhora(a.id);
      hechos++;
      await anotarActividad(
        { empresaId: a.empresa_id },
        "reintento",
        `Volvimos a correr «${obtenerAutomatizacion(a.tipo)?.titulo ?? a.tipo}» porque había fallado por un problema pasajero (intento ${intento} de ${MAX_REINTENTOS}).`,
      );
    } catch (e) {
      // n8n no tomó el pedido: se prueba de nuevo en 10 minutos, sin contar este intento.
      console.error("reintento", a.id, e);
      await admin
        .from("automatizaciones_activas")
        .update({ reintento_el: new Date(Date.now() + 10 * MINUTO).toISOString(), reintentos_seguidos: intento - 1 })
        .eq("id", a.id);
    }
  }
  return hechos;
}

/* ---------- 4. Lo que quedó esperando ---------- */

export type OrigenEvento = "formulario" | "whatsapp" | "instagram" | "messenger";

/**
 * Guarda algo que no se le pudo pasar a n8n (un contacto del formulario, un
 * mensaje) para que el mantenimiento lo vuelva a mandar. Devuelve si quedó
 * guardado.
 */
export async function guardarEventoPendiente(evento: {
  empresaId: string;
  automatizacionId: string;
  origen: OrigenEvento;
  datos: Record<string, unknown>;
  error: unknown;
}) {
  const { error } = await supabaseAdmin()
    .from("eventos_pendientes")
    .insert({
      empresa_id: evento.empresaId,
      automatizacion_id: evento.automatizacionId,
      origen: evento.origen,
      datos: evento.datos as Json,
      intentos: 1,
      proximo_el: new Date(Date.now() + esperaDelEvento(1)).toISOString(),
      ultimo_error: (evento.error instanceof Error ? evento.error.message : String(evento.error)).slice(0, 500),
    });
  if (error) console.error("guardar evento pendiente", error);
  return !error;
}

const recorte = (t: unknown, largo: number) => {
  const s = String(t ?? "").trim();
  return s.length > largo ? `${s.slice(0, largo - 1)}…` : s;
};

/** Lo que se le cuenta a la empresa de cada evento. */
function describir(origen: string, datos: Record<string, unknown>) {
  if (origen === "formulario") return `un contacto del formulario (${recorte(datos.nombre, 60)}, ${recorte(datos.email, 80)})`;
  const canal = origen === "instagram" ? "Instagram" : origen === "messenger" ? "Facebook" : "WhatsApp";
  return `un mensaje de ${canal} («${recorte(datos.texto, 80) || "sin texto"}»)`;
}

async function eventosPendientes() {
  const admin = supabaseAdmin();
  const { data: eventos } = await admin
    .from("eventos_pendientes")
    .select("id, empresa_id, automatizacion_id, origen, datos, intentos, creado_el")
    .eq("estado", "pendiente")
    .lte("proximo_el", new Date().toISOString())
    .order("creado_el", { ascending: true })
    .limit(20);

  const resumen = { entregados: 0, esperando: 0, descartados: 0 };
  for (const ev of eventos ?? []) {
    const datos = (ev.datos ?? {}) as Record<string, unknown>;
    const que = describir(ev.origen, datos);

    if (Date.now() - Date.parse(ev.creado_el) > (VIDA_DEL_EVENTO[ev.origen] ?? UN_DIA)) {
      await admin.from("eventos_pendientes").update({ estado: "descartado" }).eq("id", ev.id);
      const queHacer = ev.origen === "formulario" ? "Escribile vos." : "Respondele vos desde la app.";
      await admin.from("ejecuciones").insert({
        automatizacion_id: ev.automatizacion_id,
        empresa_id: ev.empresa_id,
        resultado: "error",
        detalle: `Llegó ${que}, pero no pudimos procesarlo a tiempo porque el motor de automatizaciones no respondía. ${queHacer}`,
      });
      await anotarActividad({ empresaId: ev.empresa_id }, "recupero", `No pudimos procesar a tiempo ${que}: quedó en el Historial para que lo veas.`);
      resumen.descartados++;
      continue;
    }

    const { data: automatizacion } = await admin
      .from("automatizaciones_activas")
      .select("estado")
      .eq("id", ev.automatizacion_id)
      .maybeSingle();
    if (automatizacion?.estado !== "activa") {
      // En pausa: se manda cuando la reanuden (si no pasa demasiado tiempo).
      await admin
        .from("eventos_pendientes")
        .update({ proximo_el: new Date(Date.now() + 30 * MINUTO).toISOString() })
        .eq("id", ev.id);
      resumen.esperando++;
      continue;
    }

    try {
      await ejecutarAhora(ev.automatizacion_id, datos);
      await admin.from("eventos_pendientes").update({ estado: "entregado", intentos: ev.intentos + 1 }).eq("id", ev.id);
      await anotarActividad(
        { empresaId: ev.empresa_id },
        "recupero",
        `Procesamos ${que}, que había quedado esperando porque el motor de automatizaciones no respondía.`,
      );
      resumen.entregados++;
    } catch (e) {
      const intentos = ev.intentos + 1;
      await admin
        .from("eventos_pendientes")
        .update({
          intentos,
          proximo_el: new Date(Date.now() + esperaDelEvento(intentos)).toISOString(),
          ultimo_error: (e instanceof Error ? e.message : String(e)).slice(0, 500),
        })
        .eq("id", ev.id);
      resumen.esperando++;
    }
  }
  return resumen;
}

/* ---------- Todo junto ---------- */

let corriendo: Promise<Record<string, unknown>> | null = null;

export function correrMantenimiento() {
  corriendo ??= (async () => {
    if (!motorConfigurado) return { ok: false, motivo: "El motor no está configurado" };
    const resumen: Record<string, unknown> = { ok: true };
    const pasos: [string, () => Promise<unknown>][] = [
      ["sinAnotar", () => recuperarSinAnotar()],
      ["vueltas", ultimasVueltas],
      ["reintentos", reintentos],
      ["eventos", eventosPendientes],
    ];
    for (const [nombre, paso] of pasos) {
      try {
        resumen[nombre] = await paso();
      } catch (e) {
        console.error(`mantenimiento: ${nombre}`, e);
        resumen[nombre] = { error: e instanceof Error ? e.message : String(e) };
        resumen.ok = false;
      }
    }
    return resumen;
  })().finally(() => {
    corriendo = null;
  });
  return corriendo;
}
