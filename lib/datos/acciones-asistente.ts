"use server";

/*
  «Contanos qué querés automatizar» y los pedidos de automatizaciones
  (2026-11-14, pedido del usuario). El asistente le pregunta a Gemini qué
  automatizaciones del catálogo sirven para lo que escribió la empresa (no
  guarda nada); si el catálogo no alcanza, la empresa decide mandarlo como
  pedido. Los pedidos se ven solo en la propia empresa; el equipo los ve
  todos en Supabase (tabla pedidos_automatizacion).
*/

import "server-only";
import { z } from "zod";
import {
  LARGO_MAXIMO,
  LARGO_MINIMO,
  leerRecomendacion,
  pedidoParaIA,
  type Recomendacion,
} from "@/lib/asistente/recomendar";
import { habilitadas } from "@/lib/catalogo";
import { dentroDelLimite } from "@/lib/limites";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { contexto } from "./contexto";
import type { Resultado } from "./tipos";

const SIN_SESION = { ok: false, error: "Tu sesión se cerró. Volvé a ingresar." } as const;
const CLAVE_IA = process.env.GEMINI_API_KEY ?? "";
/** El mismo modelo que las plantillas; si está saturado (503/429), uno más nuevo. */
const MODELOS = ["gemini-3.1-flash-lite", "gemini-3.5-flash-lite"];
const HORA = 3600_000;

const Texto = z
  .string()
  .trim()
  .min(LARGO_MINIMO, "Contanos un poco más (al menos una frase).")
  .max(LARGO_MAXIMO, `Es demasiado largo: hasta ${LARGO_MAXIMO} caracteres.`);

async function preguntarAGemini(cuerpo: unknown) {
  for (const modelo of MODELOS) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": CLAVE_IA },
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(30_000),
    });
    if (r.ok) return r.json();
    if (![429, 500, 503].includes(r.status)) throw new Error(`Gemini respondió ${r.status}`);
  }
  throw new Error("Gemini está saturado");
}

export async function recomendarAutomatizaciones(texto: string): Promise<Resultado & { recomendacion?: Recomendacion }> {
  const ctx = await contexto();
  if (!ctx) return SIN_SESION;
  const datos = Texto.safeParse(texto);
  if (!datos.success) return { ok: false, error: datos.error.issues[0].message };
  if (!CLAVE_IA) return { ok: false, error: "El asistente todavía no está disponible." };
  if (!dentroDelLimite(`asistente:${ctx.empresaId}`, 20, HORA)) {
    return { ok: false, error: "Hiciste muchas consultas seguidas. Probá de nuevo en un rato, o buscá en el catálogo." };
  }

  const { data: empresa } = await supabaseAdmin().from("empresas").select("rubro").eq("id", ctx.empresaId).maybeSingle();
  // Las deshabilitadas (Meta) no se recomiendan.
  const catalogo = habilitadas.map((a) => ({
    slug: a.slug,
    titulo: a.titulo,
    beneficio: a.beneficio,
    cuando: a.cuando,
    entonces: a.entonces,
    herramientas: a.herramientas,
  }));
  try {
    const respuesta = await preguntarAGemini(pedidoParaIA(datos.data, catalogo, { rubro: empresa?.rubro }));
    const recomendacion = leerRecomendacion(respuesta, catalogo.map((a) => a.slug));
    if (!recomendacion) return { ok: false, error: "No pudimos entender bien el pedido. Probá contarlo de otra manera." };
    return { ok: true, recomendacion };
  } catch (e) {
    console.error("recomendarAutomatizaciones", e);
    return { ok: false, error: "El asistente no responde en este momento. Probá en un rato, o buscá en el catálogo." };
  }
}

const Pedido = z.object({ texto: z.string().trim().min(LARGO_MINIMO).max(1500), origen: z.enum(["manual", "asistente"]) });

export async function pedirAutomatizacion(texto: string, origen: "manual" | "asistente"): Promise<Resultado> {
  const ctx = await contexto();
  if (!ctx) return SIN_SESION;
  const datos = Pedido.safeParse({ texto, origen });
  if (!datos.success) {
    return { ok: false, error: datos.error.issues[0]?.code === "too_small" ? "Contanos un poco más (al menos una frase)." : "Es demasiado largo." };
  }
  if (!dentroDelLimite(`pedido:${ctx.empresaId}`, 10, 24 * HORA)) {
    return { ok: false, error: "Ya mandaste varios pedidos hoy. Mañana podés mandar más." };
  }

  const admin = supabaseAdmin();
  // El mismo pedido dos veces seguidas (doble clic, volver a mandar) no se repite.
  const { data: igual } = await admin
    .from("pedidos_automatizacion")
    .select("id")
    .eq("empresa_id", ctx.empresaId)
    .eq("texto", datos.data.texto)
    .gte("creado_el", new Date(Date.now() - 24 * HORA).toISOString())
    .limit(1);
  if (igual?.length) return { ok: true };

  const { error } = await admin.from("pedidos_automatizacion").insert({
    empresa_id: ctx.empresaId,
    usuario_id: ctx.usuarioId,
    texto: datos.data.texto,
    origen: datos.data.origen,
  });
  if (error) {
    console.error("pedirAutomatizacion", error);
    return { ok: false, error: "No pudimos guardar el pedido. Probá de nuevo en un rato." };
  }
  return { ok: true };
}
