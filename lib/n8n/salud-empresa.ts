import "server-only";
import { obtenerAutomatizacion } from "@/lib/catalogo";
import { capacidades } from "@/lib/datos/capacidades";
import { saludDe } from "@/lib/datos/salud";
import { textoDeSalud } from "@/lib/datos/salud-texto";
import { fechaHora } from "@/lib/formato";
import { supabaseAdmin } from "@/lib/supabase/admin";

/*
  Lo que «Aviso de problemas en tus automatizaciones» le cuenta a la empresa
  (POST /api/n8n/salud): las fallas de las últimas 24 horas que quedaron en el
  Historial y lo que hoy pide atención según el monitor (atrasadas, cuentas
  desconectadas, reintentos, cosas esperando al motor). Usa las mismas reglas
  y los mismos textos que el panel (lib/datos/salud.ts y salud-texto.ts).
  No se cuenta a sí misma ni a las que están en pausa.
*/

const DIA = 24 * 60 * 60 * 1000;
/** Para que el mail no sea eterno: el resto se ve en el panel. */
const MAXIMO = 20;

export interface Problema {
  automatizacion: string;
  /** Cuándo pasó (solo las fallas), en hora de Argentina. */
  cuando?: string;
  texto: string;
}

export interface InformeSalud {
  empresa: string;
  /** Cuántas automatizaciones activas se revisaron (sin contar el aviso). */
  revisadas: number;
  fallas: Problema[];
  revisar: Problema[];
  /** Fallas que no entraron en el mail. */
  masFallas: number;
  panel: string;
}

export async function informeDeSalud(automatizacionId: string, ahora = Date.now()): Promise<InformeSalud | null> {
  const admin = supabaseAdmin();
  const { data: propia } = await admin
    .from("automatizaciones_activas")
    .select("id, empresa_id, empresas(nombre)")
    .eq("id", automatizacionId)
    .maybeSingle();
  if (!propia) return null;
  const empresaId = propia.empresa_id;

  const [activas, ejecuciones, conexiones, pendientes] = await Promise.all([
    admin
      .from("automatizaciones_activas")
      .select("id, tipo, estado, creada_el, ultima_vuelta_el, ultima_vuelta_ok, ultima_ejecucion_el, reintento_el")
      .eq("empresa_id", empresaId)
      .neq("estado", "eliminada")
      .neq("id", automatizacionId),
    admin
      .from("ejecuciones")
      .select("automatizacion_id, fecha, resultado, detalle")
      .eq("empresa_id", empresaId)
      .neq("automatizacion_id", automatizacionId)
      .gte("fecha", new Date(ahora - 7 * DIA).toISOString())
      .order("fecha", { ascending: false })
      .limit(1000),
    admin
      .from("conexiones")
      .select("proveedor, conectada, vencida_el, n8n_credencial, n8n_credencial_sheets, n8n_credencial_gmail")
      .eq("empresa_id", empresaId),
    admin.from("eventos_pendientes").select("automatizacion_id").eq("empresa_id", empresaId).eq("estado", "pendiente"),
  ]);
  for (const r of [activas, ejecuciones, conexiones, pendientes]) {
    if (r.error) throw new Error(`No se pudo leer la base: ${r.error.message}`);
  }

  // Igual que el panel (lib/datos/supabase.ts): una conexión sin credenciales en n8n no cuenta.
  const conexion = (p: string) => conexiones.data!.find((c) => c.proveedor === p);
  const google = conexion("google");
  const mercadoPago = conexion("mercadopago");
  const mercadoLibre = conexion("mercadolibre");
  const cuentas = {
    google: {
      ok: Boolean(google?.conectada && google.n8n_credencial_sheets && google.n8n_credencial_gmail),
      vencida: Boolean(google?.vencida_el),
    },
    mercadoPago: { ok: Boolean(mercadoPago?.conectada && mercadoPago.n8n_credencial), vencida: Boolean(mercadoPago?.vencida_el) },
    mercadoLibre: { ok: Boolean(mercadoLibre?.conectada && mercadoLibre.n8n_credencial), vencida: Boolean(mercadoLibre?.vencida_el) },
    whatsapp: { ok: Boolean(conexion("whatsapp")?.conectada && conexion("whatsapp")?.n8n_credencial), vencida: false },
    instagram: { ok: Boolean(conexion("instagram")?.conectada && conexion("instagram")?.n8n_credencial), vencida: false },
    messenger: { ok: Boolean(conexion("messenger")?.conectada && conexion("messenger")?.n8n_credencial), vencida: false },
  };

  const enMarcha = activas.data!.filter((a) => a.estado !== "pausada" && capacidades.motor.some((m) => m === a.tipo));
  const titulo = (tipo: string) => obtenerAutomatizacion(tipo)?.titulo ?? tipo;

  // Fallas de las últimas 24 horas (la misma falla repetida, una sola vez).
  const vistas = new Set<string>();
  const todasLasFallas: Problema[] = [];
  for (const e of ejecuciones.data!) {
    if (e.resultado !== "error" || ahora - Date.parse(e.fecha) > DIA) continue;
    if (!enMarcha.some((a) => a.id === e.automatizacion_id)) continue;
    const clave = `${e.automatizacion_id}|${e.detalle}`;
    if (vistas.has(clave)) continue;
    vistas.add(clave);
    const tipo = enMarcha.find((a) => a.id === e.automatizacion_id)!.tipo;
    todasLasFallas.push({ automatizacion: titulo(tipo), cuando: fechaHora(e.fecha), texto: e.detalle });
  }

  // Lo que hoy pide atención según el monitor (los errores ya están en las fallas).
  const revisar: Problema[] = [];
  for (const a of enMarcha) {
    const auto = obtenerAutomatizacion(a.tipo);
    if (!auto) continue;
    const falta =
      (auto.requiereGoogle && (!cuentas.google.ok || cuentas.google.vencida) && "Google") ||
      (auto.requiereMercadoPago && (!cuentas.mercadoPago.ok || cuentas.mercadoPago.vencida) && "Mercado Pago") ||
      (auto.requiereMercadoLibre && (!cuentas.mercadoLibre.ok || cuentas.mercadoLibre.vencida) && "Mercado Libre") ||
      (auto.requiereWhatsApp && !cuentas.whatsapp.ok && "WhatsApp") ||
      (auto.requiereInstagram && !cuentas.instagram.ok && "Instagram") ||
      (auto.requiereMessenger && !cuentas.messenger.ok && "Facebook") ||
      undefined;
    const registro = ejecuciones.data!.find((e) => e.automatizacion_id === a.id);
    const salud = saludDe(
      {
        estado: a.estado as "activa" | "error",
        frecuencia: auto.frecuencia,
        creadaEl: a.creada_el,
        ultimaVueltaEl: a.ultima_vuelta_el,
        ultimaVueltaOk: a.ultima_vuelta_ok,
        ultimaEjecucionEl: a.ultima_ejecucion_el,
        reintentoEl: a.reintento_el,
        ultimoRegistro: registro && {
          fecha: registro.fecha,
          resultado: registro.resultado as "ok" | "error",
          detalle: registro.detalle,
        },
        pendientes: pendientes.data!.filter((p) => p.automatizacion_id === a.id).length,
        faltaCuenta: falta || undefined,
      },
      ahora,
    );
    if (salud.nivel === "bien" || salud.nivel === "pausada" || (salud.nivel === "problema" && salud.motivo === "error")) continue;
    const texto = textoDeSalud(salud, ahora, { correPorHorario: Boolean(auto.frecuencia) });
    revisar.push({ automatizacion: auto.titulo, texto: [texto.titulo, texto.detalle].filter(Boolean).join(". ") });
  }

  const empresa = (propia.empresas as { nombre: string } | null)?.nombre ?? "";
  return {
    empresa,
    revisadas: enMarcha.length,
    fallas: todasLasFallas.slice(0, MAXIMO),
    masFallas: Math.max(todasLasFallas.length - MAXIMO, 0),
    revisar: revisar.slice(0, MAXIMO),
    panel: `${(process.env.NEXT_PUBLIC_URL_APP ?? "").replace(/\/+$/, "")}/inicio`,
  };
}
