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
import { borrarWorkflow, despublicar, sincronizarWorkflow, usaMotor } from "@/lib/n8n/motor";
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
const YA_ACTIVA = {
  ok: false,
  error: "Esta automatización ya está activa. Podés editar su configuración desde Activas.",
} as const;
const ERROR_MOTOR = {
  ok: false,
  error: "No pudimos comunicarnos con el motor de automatizaciones. Probá de nuevo en un rato.",
} as const;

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

/** Para que en n8n se sepa de qué empresa es cada workflow. */
async function nombreEmpresa(empresaId: string) {
  const { data } = await supabaseAdmin()
    .from("empresas")
    .select("nombre")
    .eq("id", empresaId)
    .maybeSingle();
  return data?.nombre ?? "Empresa";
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

  const admin = supabaseAdmin();
  const { data: existente } = await admin
    .from("automatizaciones_activas")
    .select("id")
    .eq("empresa_id", ctx.empresaId)
    .eq("tipo", auto.slug)
    .maybeSingle();
  if (existente) return YA_ACTIVA;

  // El id se elige acá porque el workflow de n8n lo necesita antes de guardar la fila.
  const id = randomUUID();
  let workflowId: string | null = null;
  if (usaMotor(auto.slug)) {
    try {
      workflowId = await sincronizarWorkflow({
        id,
        tipo: auto.slug,
        config: validada.config,
        estado: "activa",
        workflowId: null,
        empresa: await nombreEmpresa(ctx.empresaId),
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
    .select("tipo, estado, n8n_workflow_id")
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
    try {
      workflowId = await sincronizarWorkflow({
        id,
        tipo: auto.slug,
        config: validada.config,
        estado: fila.estado === "activa" ? "activa" : "pausada",
        workflowId,
        empresa: await nombreEmpresa(ctx.empresaId),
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
    .select("tipo, config, n8n_workflow_id")
    .eq("id", id)
    .eq("empresa_id", ctx.empresaId)
    .maybeSingle();
  const auto = fila ? obtenerAutomatizacion(fila.tipo) : undefined;
  if (!fila || !auto) return NO_ENCONTRADA;

  if (estado === "activa" && auto.requiereGoogle && !(await googleConectado(ctx.empresaId))) {
    return { ok: false, error: "Para reanudarla, primero conectá tu cuenta de Google." };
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
          empresa: await nombreEmpresa(ctx.empresaId),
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
  return { ok: true };
}
