/*
  Los reclamos que llegan por WhatsApp e Instagram («Reclamos de clientes»):
  los mensajes que la IA marcó como reclamo o de un cliente disconforme. Varios
  mensajes seguidos de la misma persona son un solo reclamo; si pasan más de
  RECLAMO_NUEVO_DIAS sin quejas, el siguiente es otro. El id del reclamo es el
  de su primer mensaje (así n8n lo suma a la planilla una sola vez). Pura y
  sin dependencias (la prueba es lib/mensajes/reclamos.test.ts).
*/

export interface MensajeReclamo {
  id: string;
  canal: string;
  contacto: string;
  nombre: string | null;
  texto: string;
  fecha: string;
}

export interface ReclamoPorMensajes {
  /** El id del primer mensaje del reclamo. */
  id: string;
  canal: string;
  contacto: string;
  nombre: string;
  /** Los mensajes del reclamo, juntos (hasta 3). */
  texto: string;
  /** La fecha del primer mensaje. */
  fecha: string;
}

const DIA = 86400_000;
/** Sin quejas durante estos días, el próximo mensaje de queja es un reclamo nuevo. */
export const RECLAMO_NUEVO_DIAS = 3;
/** Se devuelven los reclamos que empezaron en estos últimos días (se miran más para atrás, para agrupar bien). */
export const DIAS_RECLAMOS = 7;
export const DIAS_PARA_AGRUPAR = 14;

/** mensajes: los de queja de los últimos DIAS_PARA_AGRUPAR días, en cualquier orden. */
export function agruparReclamos(mensajes: MensajeReclamo[], ahora: number): ReclamoPorMensajes[] {
  const porConversacion = new Map<string, MensajeReclamo[]>();
  for (const m of mensajes) {
    const clave = `${m.canal}:${m.contacto}`;
    porConversacion.set(clave, [...(porConversacion.get(clave) ?? []), m]);
  }
  const reclamos: ReclamoPorMensajes[] = [];
  for (const lista of porConversacion.values()) {
    lista.sort((a, b) => Date.parse(a.fecha) - Date.parse(b.fecha));
    let actual: { primero: MensajeReclamo; textos: string[]; ultimo: number; nombre: string } | null = null;
    const cerrar = () => {
      if (actual && Date.parse(actual.primero.fecha) >= ahora - DIAS_RECLAMOS * DIA) {
        reclamos.push({
          id: actual.primero.id,
          canal: actual.primero.canal,
          contacto: actual.primero.contacto,
          nombre: actual.nombre,
          texto: actual.textos.slice(0, 3).join(" / "),
          fecha: actual.primero.fecha,
        });
      }
    };
    for (const m of lista) {
      const cuando = Date.parse(m.fecha);
      if (actual && cuando - actual.ultimo <= RECLAMO_NUEVO_DIAS * DIA) {
        actual.textos.push(m.texto);
        actual.ultimo = cuando;
        if (m.nombre) actual.nombre = m.nombre;
        continue;
      }
      cerrar();
      actual = { primero: m, textos: [m.texto], ultimo: cuando, nombre: m.nombre ?? "" };
    }
    cerrar();
  }
  return reclamos.sort((a, b) => Date.parse(a.fecha) - Date.parse(b.fecha));
}
