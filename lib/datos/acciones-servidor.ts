"use server";

/*
  Acciones que cambian datos sensibles. Corren en el servidor: verifican al
  usuario con su sesión, buscan su empresa y recién ahí escriben con la clave
  secreta (filtrando siempre por esa empresa). En la etapa 3, acá se suman las
  llamadas a n8n para crear, activar y desactivar los workflows.
*/

import { randomBytes } from "node:crypto";
import { automatizaciones, obtenerAutomatizacion } from "@/lib/catalogo";
import { validarConfig } from "@/lib/catalogo/validacion";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServidor } from "@/lib/supabase/servidor";
import type { ConfigAutomatizacion, Resultado } from "./tipos";

type Contexto = { usuarioId: string; email: string; empresaId: string };

const SIN_SESION = { ok: false, error: "Tu sesión se cerró. Volvé a ingresar." } as const;
const ERROR_GENERAL = {
  ok: false,
  error: "No pudimos guardar los cambios. Probá de nuevo en un rato.",
} as const;
const NO_ENCONTRADA = { ok: false, error: "No encontramos esa automatización." } as const;

async function contexto(): Promise<Contexto | null> {
  const supabase = await supabaseServidor();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  const { data: perfil } = await supabase
    .from("perfiles")
    .select("empresa_id")
    .eq("id", claims.sub)
    .maybeSingle();
  if (!perfil) return null;
  return {
    usuarioId: claims.sub,
    email: typeof claims.email === "string" ? claims.email : "",
    empresaId: perfil.empresa_id,
  };
}

function aTexto(config: ConfigAutomatizacion) {
  return Object.fromEntries(Object.entries(config ?? {}).map(([k, v]) => [k, String(v)]));
}

async function googleConectado(empresaId: string) {
  const { data } = await supabaseAdmin()
    .from("conexiones")
    .select("conectada")
    .eq("empresa_id", empresaId)
    .eq("proveedor", "google")
    .maybeSingle();
  return Boolean(data?.conectada);
}

export async function activarAutomatizacion(
  tipo: string,
  config: ConfigAutomatizacion,
): Promise<Resultado & { id?: string }> {
  const ctx = await contexto();
  if (!ctx) return SIN_SESION;
  const auto = obtenerAutomatizacion(tipo);
  if (!auto) return { ok: false, error: "Esa automatización no existe." };

  const validada = validarConfig(auto, aTexto(config));
  if (!validada.ok) return { ok: false, error: "Revisá los datos del formulario." };

  if (auto.requiereGoogle && !(await googleConectado(ctx.empresaId))) {
    return { ok: false, error: "Primero conectá tu cuenta de Google." };
  }

  const { data, error } = await supabaseAdmin()
    .from("automatizaciones_activas")
    .insert({
      empresa_id: ctx.empresaId,
      tipo: auto.slug,
      config: validada.config,
      estado: "activa",
      token_formulario: auto.slug === "seguimiento-clientes" ? randomBytes(16).toString("hex") : null,
    })
    .select("id")
    .single();

  if (error) {
    if (error.code === "23505") {
      return {
        ok: false,
        error: "Esta automatización ya está activa. Podés editar su configuración desde Activas.",
      };
    }
    console.error("activarAutomatizacion", error);
    return ERROR_GENERAL;
  }
  return { ok: true, id: data.id };
}

export async function actualizarConfigAutomatizacion(
  id: string,
  config: ConfigAutomatizacion,
): Promise<Resultado> {
  const ctx = await contexto();
  if (!ctx) return SIN_SESION;
  const admin = supabaseAdmin();

  const { data: fila } = await admin
    .from("automatizaciones_activas")
    .select("tipo")
    .eq("id", id)
    .eq("empresa_id", ctx.empresaId)
    .maybeSingle();
  const auto = fila ? obtenerAutomatizacion(fila.tipo) : undefined;
  if (!auto) return NO_ENCONTRADA;

  const validada = validarConfig(auto, aTexto(config));
  if (!validada.ok) return { ok: false, error: "Revisá los datos del formulario." };

  const { error } = await admin
    .from("automatizaciones_activas")
    .update({ config: validada.config, actualizada_el: new Date().toISOString() })
    .eq("id", id)
    .eq("empresa_id", ctx.empresaId);
  if (error) {
    console.error("actualizarConfigAutomatizacion", error);
    return ERROR_GENERAL;
  }
  return { ok: true };
}

async function cambiarEstado(id: string, estado: "activa" | "pausada"): Promise<Resultado> {
  const ctx = await contexto();
  if (!ctx) return SIN_SESION;
  const admin = supabaseAdmin();

  const { data: fila } = await admin
    .from("automatizaciones_activas")
    .select("tipo")
    .eq("id", id)
    .eq("empresa_id", ctx.empresaId)
    .maybeSingle();
  if (!fila) return NO_ENCONTRADA;

  if (
    estado === "activa" &&
    obtenerAutomatizacion(fila.tipo)?.requiereGoogle &&
    !(await googleConectado(ctx.empresaId))
  ) {
    return { ok: false, error: "Para reanudarla, primero conectá tu cuenta de Google." };
  }

  const { error } = await admin
    .from("automatizaciones_activas")
    .update({ estado, actualizada_el: new Date().toISOString() })
    .eq("id", id)
    .eq("empresa_id", ctx.empresaId);
  if (error) {
    console.error("cambiarEstado", error);
    return ERROR_GENERAL;
  }
  return { ok: true };
}

export async function pausarAutomatizacion(id: string) {
  return cambiarEstado(id, "pausada");
}

export async function reanudarAutomatizacion(id: string) {
  return cambiarEstado(id, "activa");
}

/**
 * Etapa 2: la conexión con Google todavía es simulada (se guarda el estado).
 * En la etapa 3 apunta a la cuenta de Google conectada en n8n.
 */
export async function conectarGoogle(): Promise<Resultado> {
  const ctx = await contexto();
  if (!ctx) return SIN_SESION;
  const { error } = await supabaseAdmin()
    .from("conexiones")
    .upsert({
      empresa_id: ctx.empresaId,
      proveedor: "google",
      conectada: true,
      email: ctx.email,
      conectada_el: new Date().toISOString(),
    });
  if (error) {
    console.error("conectarGoogle", error);
    return ERROR_GENERAL;
  }
  return { ok: true };
}

export async function desconectarGoogle(): Promise<Resultado> {
  const ctx = await contexto();
  if (!ctx) return SIN_SESION;
  const admin = supabaseAdmin();

  const { error } = await admin
    .from("conexiones")
    .update({ conectada: false, email: null, conectada_el: null })
    .eq("empresa_id", ctx.empresaId)
    .eq("proveedor", "google");
  if (error) {
    console.error("desconectarGoogle", error);
    return ERROR_GENERAL;
  }

  // Sin Google no pueden funcionar: las que estaban andando quedan en pausa.
  const queUsanGoogle = automatizaciones
    .filter((a) => a.requiereGoogle)
    .map((a) => a.slug);
  const { error: errorPausa } = await admin
    .from("automatizaciones_activas")
    .update({ estado: "pausada", actualizada_el: new Date().toISOString() })
    .eq("empresa_id", ctx.empresaId)
    .eq("estado", "activa")
    .in("tipo", queUsanGoogle);
  if (errorPausa) {
    console.error("desconectarGoogle (pausar)", errorPausa);
    return ERROR_GENERAL;
  }
  return { ok: true };
}
