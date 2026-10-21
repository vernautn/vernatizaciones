"use server";

/*
  Acciones que cambian datos sensibles. Corren en el servidor: verifican al
  usuario con su sesión, buscan su empresa y recién ahí escriben con la clave
  secreta (filtrando siempre por esa empresa).

  Las automatizaciones que ya tienen plantilla de n8n (lib/n8n) se crean,
  publican y despublican en n8n antes de guardar el cambio en la base: si n8n
  falla, la base no cambia y el usuario ve el error.
*/

import { randomBytes, randomUUID } from "node:crypto";
import { automatizaciones, obtenerAutomatizacion } from "@/lib/catalogo";
import { validarConfig } from "@/lib/catalogo/validacion";
import { faltaEnGoogle, leerConexionGoogle } from "@/lib/google/conexion";
import { googleConfigurado } from "@/lib/google/oauth";
import { borrarCredencialesGoogle } from "@/lib/n8n/credenciales";
import { borrarWorkflow, despublicar, sincronizarWorkflow, usaMotor } from "@/lib/n8n/motor";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { contexto, nombreEmpresa } from "./contexto";
import type { ConfigAutomatizacion, Resultado } from "./tipos";

const SIN_SESION = { ok: false, error: "Tu sesión se cerró. Volvé a ingresar." } as const;
const ERROR_GENERAL = {
  ok: false,
  error: "No pudimos guardar los cambios. Probá de nuevo en un rato.",
} as const;
const NO_ENCONTRADA = { ok: false, error: "No encontramos esa automatización." } as const;
const YA_ACTIVA = {
  ok: false,
  error: "Esta automatización ya está activa. Podés editar su configuración desde Activas.",
} as const;
const ERROR_MOTOR = {
  ok: false,
  error: "No pudimos comunicarnos con el motor de automatizaciones. Probá de nuevo en un rato.",
} as const;

function aTexto(config: ConfigAutomatizacion) {
  return Object.fromEntries(Object.entries(config ?? {}).map(([k, v]) => [k, String(v)]));
}

/**
 * Si la automatización necesita Google y a la empresa le falta la conexión o
 * algún permiso, el mensaje para mostrar. null si está todo.
 */
async function problemaConGoogle(empresaId: string, slug: string, reanudando = false) {
  if (!obtenerAutomatizacion(slug)?.requiereGoogle) return null;
  switch (faltaEnGoogle(await leerConexionGoogle(empresaId), slug)) {
    case "conexion":
      return reanudando
        ? "Para reanudarla, primero conectá tu cuenta de Google."
        : "Primero conectá tu cuenta de Google.";
    case "permisos":
      return "Esta automatización necesita permisos de Google que todavía no diste. Entrá a su configuración y tocá «Dar permisos».";
    default:
      return null;
  }
}

/** Lo que el workflow de n8n necesita saber de la empresa. */
async function empresaParaMotor(empresaId: string) {
  const [empresa, google] = await Promise.all([
    nombreEmpresa(empresaId),
    leerConexionGoogle(empresaId),
  ]);
  return {
    empresa,
    google: { sheets: google.credencialSheets, gmail: google.credencialGmail, drive: google.credencialDrive },
  };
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

  const problema = await problemaConGoogle(ctx.empresaId, auto.slug);
  if (problema) return { ok: false, error: problema };

  const admin = supabaseAdmin();
  const { data: existente } = await admin
    .from("automatizaciones_activas")
    .select("id")
    .eq("empresa_id", ctx.empresaId)
    .eq("tipo", auto.slug)
    .maybeSingle();
  if (existente) return YA_ACTIVA;

  // El id y la fecha se eligen acá porque el workflow de n8n los necesita antes de guardar la fila.
  const id = randomUUID();
  const creadaEl = new Date().toISOString();
  let workflowId: string | null = null;
  if (usaMotor(auto.slug)) {
    try {
      workflowId = await sincronizarWorkflow({
        id,
        tipo: auto.slug,
        config: validada.config,
        estado: "activa",
        workflowId: null,
        creadaEl,
        ...(await empresaParaMotor(ctx.empresaId)),
      });
    } catch (e) {
      console.error("activarAutomatizacion (n8n)", e);
      return ERROR_MOTOR;
    }
  }

  const { error } = await admin.from("automatizaciones_activas").insert({
    id,
    empresa_id: ctx.empresaId,
    tipo: auto.slug,
    config: validada.config,
    estado: "activa",
    n8n_workflow_id: workflowId,
    creada_el: creadaEl,
    token_formulario: auto.slug === "seguimiento-clientes" ? randomBytes(16).toString("hex") : null,
  });

  if (error) {
    if (workflowId) await borrarWorkflow(workflowId);
    if (error.code === "23505") return YA_ACTIVA;
    console.error("activarAutomatizacion", error);
    return ERROR_GENERAL;
  }
  return { ok: true, id };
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
    .select("tipo, estado, n8n_workflow_id, creada_el")
    .eq("id", id)
    .eq("empresa_id", ctx.empresaId)
    .maybeSingle();
  const auto = fila ? obtenerAutomatizacion(fila.tipo) : undefined;
  if (!fila || !auto) return NO_ENCONTRADA;

  const validada = validarConfig(auto, aTexto(config));
  if (!validada.ok) return { ok: false, error: "Revisá los datos del formulario." };

  // Si está en pausa y nunca llegó a n8n, el workflow se crea al reanudarla.
  let workflowId = fila.n8n_workflow_id;
  if (usaMotor(auto.slug) && (fila.estado === "activa" || workflowId)) {
    const problema = await problemaConGoogle(ctx.empresaId, auto.slug);
    if (problema) return { ok: false, error: problema };
    try {
      workflowId = await sincronizarWorkflow({
        id,
        tipo: auto.slug,
        config: validada.config,
        estado: fila.estado === "activa" ? "activa" : "pausada",
        workflowId,
        creadaEl: fila.creada_el,
        ...(await empresaParaMotor(ctx.empresaId)),
      });
    } catch (e) {
      console.error("actualizarConfigAutomatizacion (n8n)", e);
      return ERROR_MOTOR;
    }
  }

  const { error } = await admin
    .from("automatizaciones_activas")
    .update({
      config: validada.config,
      n8n_workflow_id: workflowId,
      actualizada_el: new Date().toISOString(),
    })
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
    .select("tipo, config, n8n_workflow_id, creada_el")
    .eq("id", id)
    .eq("empresa_id", ctx.empresaId)
    .maybeSingle();
  const auto = fila ? obtenerAutomatizacion(fila.tipo) : undefined;
  if (!fila || !auto) return NO_ENCONTRADA;

  if (estado === "activa") {
    const problema = await problemaConGoogle(ctx.empresaId, auto.slug, true);
    if (problema) return { ok: false, error: problema };
  }

  let workflowId = fila.n8n_workflow_id;
  if (usaMotor(auto.slug)) {
    try {
      if (estado === "activa") {
        workflowId = await sincronizarWorkflow({
          id,
          tipo: auto.slug,
          config: fila.config as ConfigAutomatizacion,
          estado,
          workflowId,
          creadaEl: fila.creada_el,
          ...(await empresaParaMotor(ctx.empresaId)),
        });
      } else if (workflowId) {
        await despublicar(workflowId);
      }
    } catch (e) {
      console.error("cambiarEstado (n8n)", e);
      return ERROR_MOTOR;
    }
  }

  const { error } = await admin
    .from("automatizaciones_activas")
    .update({ estado, n8n_workflow_id: workflowId, actualizada_el: new Date().toISOString() })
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
 * Conexión simulada (etapa 2), solo cuando no hay OAuth de Google configurado.
 * La real pasa por /api/google/conectar y /api/google/callback.
 */
export async function conectarGoogle(): Promise<Resultado> {
  const ctx = await contexto();
  if (!ctx) return SIN_SESION;
  if (googleConfigurado) {
    return { ok: false, error: "Para conectar tu cuenta, usá el botón «Conectar cuenta de Google»." };
  }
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

  // Sin Google no pueden funcionar: las que estaban andando quedan en pausa.
  const queUsanGoogle = automatizaciones
    .filter((a) => a.requiereGoogle)
    .map((a) => a.slug);

  const { data: enN8n } = await admin
    .from("automatizaciones_activas")
    .select("n8n_workflow_id")
    .eq("empresa_id", ctx.empresaId)
    .eq("estado", "activa")
    .in("tipo", queUsanGoogle)
    .not("n8n_workflow_id", "is", null);
  for (const { n8n_workflow_id } of enN8n ?? []) {
    // Si n8n no contesta, igual se pausan en la base: sin Google, cada
    // ejecución que se escape va a fallar y quedar como error en el Historial.
    await despublicar(n8n_workflow_id!).catch((e) => console.error("desconectarGoogle (n8n)", e));
  }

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

  // Los tokens viven en las credenciales de n8n: si no se pueden borrar, la
  // conexión sigue figurando para poder reintentar.
  const conexion = await leerConexionGoogle(ctx.empresaId);
  try {
    await borrarCredencialesGoogle([conexion.credencialSheets, conexion.credencialGmail, conexion.credencialDrive]);
  } catch (e) {
    console.error("desconectarGoogle (credenciales)", e);
    return ERROR_MOTOR;
  }

  const { error } = await admin
    .from("conexiones")
    .update({
      conectada: false,
      email: null,
      conectada_el: null,
      n8n_credencial_sheets: null,
      n8n_credencial_gmail: null,
      n8n_credencial_drive: null,
      permisos: "",
    })
    .eq("empresa_id", ctx.empresaId)
    .eq("proveedor", "google");
  if (error) {
    console.error("desconectarGoogle", error);
    return ERROR_GENERAL;
  }
  return { ok: true };
}
