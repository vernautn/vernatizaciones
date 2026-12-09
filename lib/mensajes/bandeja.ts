/*
  La bandeja de mensajes del panel (etapa 6b, módulo 5): las conversaciones de
  WhatsApp, Instagram y Messenger que responde la IA, cuáles esperan a una persona y los
  tiempos de respuesta. Pura y sin dependencias: la usan la pantalla Mensajes y
  la barra lateral (contador), y la prueba lib/mensajes/bandeja.test.ts.

  Un mensaje que llega espera a una persona si nadie lo marcó como atendido y
  la IA dijo que hacía falta alguien (derivar) o no se le pudo responder (no
  hay respuesta después). Los anteriores a la bandeja no tienen clasificación:
  solo cuentan si quedaron sin respuesta.
*/

export type CanalMensaje = "whatsapp" | "instagram" | "messenger";
export type CategoriaMensaje = "presupuesto" | "pedido" | "turno" | "reclamo" | "consulta" | "otra";

export interface MensajeBandeja {
  id: string;
  canal: CanalMensaje;
  contacto: string;
  nombre: string | null;
  direccion: "entrante" | "saliente";
  texto: string;
  fecha: string;
  categoria: CategoriaMensaje | null;
  derivar: boolean | null;
  insatisfecho: boolean | null;
  motivo: string | null;
  /** Qué tan probable es que termine en una venta (0 a 100), según la IA. */
  puntaje: number | null;
  atendidoEl: string | null;
  /** Meta avisó que esta respuesta no le llegó al cliente: el motivo (si no, null). */
  noEntregado: string | null;
}

/** espera: hace falta una persona · sin-respuesta: no le pudimos responder · al-dia: no hay nada que hacer. */
export type EstadoConversacion = "espera" | "sin-respuesta" | "al-dia";

export interface Conversacion {
  /** canal:contacto */
  clave: string;
  canal: CanalMensaje;
  contacto: string;
  nombre: string | null;
  /** Del más viejo al más nuevo. */
  mensajes: MensajeBandeja[];
  ultimaFecha: string;
  estado: EstadoConversacion;
  /** Desde cuándo espera a una persona (el primer mensaje sin atender). */
  esperaDesde: string | null;
  /** Algún mensaje sin atender es de un cliente disconforme. */
  insatisfecho: boolean;
  /** Lo último que dijo la IA sobre qué quiere el cliente. */
  categoria: CategoriaMensaje | null;
  /** Por qué se derivó (el último mensaje sin atender). */
  motivo: string | null;
  /** El puntaje más alto de sus mensajes (qué tan probable es que compre), o null. */
  interes: number | null;
}

/** Desde este puntaje, la conversación es de alguien interesado en comprar (#73). */
export const INTERES_ALTO = 70;

/** Un mensaje recién llegado todavía se está respondiendo: no cuenta como «sin respuesta» hasta pasado esto. */
export const MARGEN_RESPUESTA_MS = 2 * 60_000;

const ms = (fecha: string) => Date.parse(fecha);

/**
  Si el mensaje que llegó tuvo respuesta (algún mensaje nuestro después, antes
  de `hasta`). Una respuesta que Meta no entregó no cuenta: el cliente no la vio.
*/
function respondido(m: MensajeBandeja, conversacion: MensajeBandeja[], hasta = Infinity) {
  const desde = ms(m.fecha);
  return conversacion.some(
    (o) => o.direccion === "saliente" && !o.noEntregado && ms(o.fecha) >= desde && ms(o.fecha) <= hasta,
  );
}

/** Por qué un mensaje que llegó espera a una persona (null si no espera). */
function pendiente(m: MensajeBandeja, conversacion: MensajeBandeja[], ahora: number): "espera" | "sin-respuesta" | null {
  if (m.direccion !== "entrante" || m.atendidoEl) return null;
  if (m.derivar === true || m.insatisfecho === true) return "espera";
  if (!respondido(m, conversacion) && ahora - ms(m.fecha) > MARGEN_RESPUESTA_MS) return "sin-respuesta";
  return null;
}

/** Las conversaciones, de la más reciente a la más vieja. */
export function armarConversaciones(mensajes: MensajeBandeja[], ahora: number): Conversacion[] {
  const grupos = new Map<string, MensajeBandeja[]>();
  for (const m of mensajes) {
    const clave = `${m.canal}:${m.contacto}`;
    const lista = grupos.get(clave);
    if (lista) lista.push(m);
    else grupos.set(clave, [m]);
  }
  const conversaciones: Conversacion[] = [];
  for (const [clave, lista] of grupos) {
    lista.sort((a, b) => ms(a.fecha) - ms(b.fecha));
    const pendientes = lista.map((m) => ({ m, por: pendiente(m, lista, ahora) })).filter((p) => p.por);
    const entrantes = lista.filter((m) => m.direccion === "entrante");
    const ultimoPendiente = pendientes[pendientes.length - 1]?.m;
    conversaciones.push({
      clave,
      canal: lista[0].canal,
      contacto: lista[0].contacto,
      nombre: [...entrantes].reverse().find((m) => m.nombre)?.nombre ?? null,
      mensajes: lista,
      ultimaFecha: lista[lista.length - 1].fecha,
      estado: pendientes.some((p) => p.por === "espera")
        ? "espera"
        : pendientes.length > 0
          ? "sin-respuesta"
          : "al-dia",
      esperaDesde: pendientes[0]?.m.fecha ?? null,
      insatisfecho: pendientes.some((p) => p.m.insatisfecho === true),
      categoria: [...entrantes].reverse().find((m) => m.categoria)?.categoria ?? null,
      motivo: ultimoPendiente?.motivo ?? null,
      interes: entrantes.reduce<number | null>((max, m) => (m.puntaje !== null && (max === null || m.puntaje > max) ? m.puntaje : max), null),
    });
  }
  return conversaciones.sort((a, b) => ms(b.ultimaFecha) - ms(a.ultimaFecha));
}

/** Cuántas conversaciones esperan a una persona (el contador de la barra lateral). */
export function cantidadEsperando(mensajes: MensajeBandeja[], ahora: number) {
  return armarConversaciones(mensajes, ahora).filter((c) => c.estado !== "al-dia").length;
}

const mediana = (valores: number[]) => {
  if (valores.length === 0) return null;
  const orden = [...valores].sort((a, b) => a - b);
  const medio = Math.floor(orden.length / 2);
  return orden.length % 2 ? orden[medio] : Math.round((orden[medio - 1] + orden[medio]) / 2);
};

export interface ResumenBandeja {
  conversaciones: number;
  /** Las que esperan a una persona (incluye las que no se pudieron responder). */
  esperando: number;
  /** Desde cuándo espera la que más espera. */
  masViejaDesde: string | null;
  /** Conversaciones con un reclamo o un cliente disconforme. */
  reclamos: number;
  /** Conversaciones de gente interesada en comprar (puntaje alto). */
  interesados: number;
  /** Mediana de lo que tardó la IA en responder (milisegundos). */
  demoraIA: number | null;
  respuestasIA: number;
  /** Mediana de lo que tardó alguien de la empresa en marcar atendida una conversación que esperaba (milisegundos). */
  demoraPersonas: number | null;
  atendidas: number;
}

/** Los números de la bandeja (#57, tiempos de respuesta), con los mensajes que hay (los últimos 30 días). */
export function resumirBandeja(mensajes: MensajeBandeja[], ahora: number): ResumenBandeja {
  const conversaciones = armarConversaciones(mensajes, ahora);
  const demorasIA: number[] = [];
  const atenciones = new Map<string, number>();
  for (const c of conversaciones) {
    for (const m of c.mensajes) {
      if (m.direccion !== "entrante") continue;
      // La IA: del mensaje que llegó a la primera respuesta (si fue en menos de 10 minutos, es de ella).
      const respuesta = c.mensajes.find((o) => o.direccion === "saliente" && ms(o.fecha) >= ms(m.fecha));
      const demora = respuesta ? ms(respuesta.fecha) - ms(m.fecha) : NaN;
      if (demora >= 0 && demora <= 10 * 60_000) demorasIA.push(demora);
      // Las personas: los que esperaban a alguien (derivados o sin respuesta) hasta que se marcó atendida.
      if (!m.atendidoEl) continue;
      const esperaba = m.derivar === true || m.insatisfecho === true || !respondido(m, c.mensajes, ms(m.atendidoEl));
      if (!esperaba) continue;
      // Una vez por cada vez que se marcó atendida: desde el primero que esperaba.
      const clave = `${c.clave}|${m.atendidoEl}`;
      const anterior = atenciones.get(clave);
      const espera = ms(m.atendidoEl) - ms(m.fecha);
      if (anterior === undefined || espera > anterior) atenciones.set(clave, espera);
    }
  }
  const esperando = conversaciones.filter((c) => c.estado !== "al-dia");
  return {
    conversaciones: conversaciones.length,
    esperando: esperando.length,
    masViejaDesde:
      esperando.map((c) => c.esperaDesde).filter((f): f is string => Boolean(f)).sort((a, b) => ms(a) - ms(b))[0] ?? null,
    reclamos: conversaciones.filter((c) => c.mensajes.some((m) => m.categoria === "reclamo" || m.insatisfecho === true)).length,
    interesados: conversaciones.filter((c) => (c.interes ?? 0) >= INTERES_ALTO).length,
    demoraIA: mediana(demorasIA),
    respuestasIA: demorasIA.length,
    demoraPersonas: mediana([...atenciones.values()].filter((v) => v >= 0)),
    atendidas: atenciones.size,
  };
}

/** «12 s», «4 min», «3 h 20 min», «2 días». */
export function duracionCorta(milisegundos: number) {
  const s = Math.round(milisegundos / 1000);
  if (s < 60) return `${s} s`;
  const min = Math.round(s / 60);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return min % 60 ? `${h} h ${min % 60} min` : `${h} h`;
  const dias = Math.round(h / 24);
  return dias === 1 ? "1 día" : `${dias} días`;
}

/** El link para seguir la conversación con el cliente (en Instagram y Messenger no hay link directo: solo un id). */
export function linkParaResponder(c: Pick<Conversacion, "canal" | "contacto">) {
  return c.canal === "whatsapp" ? `https://wa.me/${c.contacto.replace(/\D/g, "")}` : null;
}
