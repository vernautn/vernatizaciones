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
import { instagramUsable, leerConexionInstagram } from "@/lib/instagram/conexion";
import { instagramConfigurado } from "@/lib/instagram/oauth";
import { leerConexionMercadoPago, mercadoPagoUsable } from "@/lib/mercadopago/conexion";
import { mercadoPagoConfigurado } from "@/lib/mercadopago/oauth";
import { borrarCredenciales } from "@/lib/n8n/credenciales";
import { borrarWorkflow, despublicar, sincronizarWorkflow, usaMotor } from "@/lib/n8n/motor";
import { empresaParaMotor } from "@/lib/n8n/sincronizar";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { datosDelNumero, ErrorWhatsApp } from "@/lib/whatsapp/api";
import { guardarConexionWhatsApp, leerConexionWhatsApp, whatsappUsable } from "@/lib/whatsapp/conexion";
import { contexto } from "./contexto";
import type { ConfigAutomatizacion, DatosWhatsApp, Resultado } from "./tipos";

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
 * Si a la empresa le falta una cuenta que la automatización necesita (Google,
 * con sus permisos, o Mercado Pago), el mensaje para mostrar. null si está todo.
 */
async function problemaConCuentas(empresaId: string, slug: string, reanudando = false) {
  const auto = obtenerAutomatizacion(slug);
  if (auto?.requiereMercadoPago && !mercadoPagoUsable(await leerConexionMercadoPago(empresaId))) {
    return reanudando
      ? "Para reanudarla, primero conectá tu cuenta de Mercado Pago."
      : "Primero conectá tu cuenta de Mercado Pago.";
  }
  if (auto?.requiereWhatsApp && !whatsappUsable(await leerConexionWhatsApp(empresaId))) {
    return reanudando ? "Para reanudarla, primero conectá tu WhatsApp." : "Primero conectá tu WhatsApp.";
  }
  if (auto?.requiereInstagram && !instagramUsable(await leerConexionInstagram(empresaId))) {
    return reanudando
      ? "Para reanudarla, primero conectá tu cuenta de Instagram."
      : "Primero conectá tu cuenta de Instagram.";
  }
  if (!auto?.requiereGoogle) return null;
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

  const problema = await problemaConCuentas(ctx.empresaId, auto.slug);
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
    const problema = await problemaConCuentas(ctx.empresaId, auto.slug);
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
    const problema = await problemaConCuentas(ctx.empresaId, auto.slug, true);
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

/**
 * Al desconectar una cuenta, las automatizaciones que la usan no pueden
 * funcionar: las que estaban andando quedan en pausa. Devuelve si salió bien.
 */
async function pausarLasQueUsan(empresaId: string, usa: (a: (typeof automatizaciones)[number]) => boolean) {
  const admin = supabaseAdmin();
  const tipos = automatizaciones.filter(usa).map((a) => a.slug);

  const { data: enN8n } = await admin
    .from("automatizaciones_activas")
    .select("n8n_workflow_id")
    .eq("empresa_id", empresaId)
    .eq("estado", "activa")
    .in("tipo", tipos)
    .not("n8n_workflow_id", "is", null);
  for (const { n8n_workflow_id } of enN8n ?? []) {
    // Si n8n no contesta, igual se pausan en la base: sin la cuenta, cada
    // ejecución que se escape va a fallar y quedar como error en el Historial.
    await despublicar(n8n_workflow_id!).catch((e) => console.error("pausarLasQueUsan (n8n)", e));
  }

  const { error } = await admin
    .from("automatizaciones_activas")
    .update({ estado: "pausada", actualizada_el: new Date().toISOString() })
    .eq("empresa_id", empresaId)
    .eq("estado", "activa")
    .in("tipo", tipos);
  if (error) console.error("pausarLasQueUsan", error);
  return !error;
}

export async function desconectarGoogle(): Promise<Resultado> {
  const ctx = await contexto();
  if (!ctx) return SIN_SESION;
  const admin = supabaseAdmin();

  if (!(await pausarLasQueUsan(ctx.empresaId, (a) => a.requiereGoogle))) return ERROR_GENERAL;

  // Los tokens viven en las credenciales de n8n: si no se pueden borrar, la
  // conexión sigue figurando para poder reintentar.
  const conexion = await leerConexionGoogle(ctx.empresaId);
  try {
    await borrarCredenciales([conexion.credencialSheets, conexion.credencialGmail, conexion.credencialDrive]);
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

/**
 * Conexión simulada, solo cuando no hay OAuth de Mercado Pago configurado.
 * La real pasa por /api/mercadopago/conectar y /api/mercadopago/callback.
 */
export async function conectarMercadoPago(): Promise<Resultado> {
  const ctx = await contexto();
  if (!ctx) return SIN_SESION;
  if (mercadoPagoConfigurado) {
    return { ok: false, error: "Para conectar tu cuenta, usá el botón «Conectar Mercado Pago»." };
  }
  const { error } = await supabaseAdmin().from("conexiones").upsert({
    empresa_id: ctx.empresaId,
    proveedor: "mercadopago",
    conectada: true,
    email: ctx.email,
    conectada_el: new Date().toISOString(),
  });
  if (error) {
    console.error("conectarMercadoPago", error);
    return ERROR_GENERAL;
  }
  return { ok: true };
}

export async function desconectarMercadoPago(): Promise<Resultado> {
  const ctx = await contexto();
  if (!ctx) return SIN_SESION;

  if (!(await pausarLasQueUsan(ctx.empresaId, (a) => Boolean(a.requiereMercadoPago)))) return ERROR_GENERAL;

  // El token vive en la credencial de n8n: si no se puede borrar, la conexión
  // sigue figurando para poder reintentar.
  const conexion = await leerConexionMercadoPago(ctx.empresaId);
  try {
    await borrarCredenciales([conexion.credencial]);
  } catch (e) {
    console.error("desconectarMercadoPago (credencial)", e);
    return ERROR_MOTOR;
  }

  const { error } = await supabaseAdmin()
    .from("conexiones")
    .update({ conectada: false, email: null, cuenta_id: null, conectada_el: null, n8n_credencial: null })
    .eq("empresa_id", ctx.empresaId)
    .eq("proveedor", "mercadopago");
  if (error) {
    console.error("desconectarMercadoPago", error);
    return ERROR_GENERAL;
  }
  return { ok: true };
}

/**
 * Conecta el número de WhatsApp de la empresa con los datos de Meta for
 * Developers. Antes de guardar, comprueba con la API de Meta que el token
 * sirve para ese número.
 */
export async function conectarWhatsApp(datos: DatosWhatsApp): Promise<Resultado> {
  const ctx = await contexto();
  if (!ctx) return SIN_SESION;
  const numeroId = String(datos?.numeroId ?? "").trim();
  const token = String(datos?.token ?? "").trim();
  if (!/^\d{5,30}$/.test(numeroId)) {
    return { ok: false, error: "El identificador del número son solo números. Copialo de Meta for Developers." };
  }
  if (token.length < 20 || token.length > 1000 || /\s/.test(token)) {
    return { ok: false, error: "El token no parece completo. Copialo de nuevo de Meta for Developers." };
  }

  let numero: string;
  try {
    ({ numero } = await datosDelNumero(numeroId, token));
  } catch (e) {
    if (e instanceof ErrorWhatsApp && [400, 401, 403, 404].includes(e.estado)) {
      return { ok: false, error: "Meta no aceptó esos datos: revisá el identificador del número y que el token no esté vencido." };
    }
    console.error("conectarWhatsApp (Meta)", e);
    return { ok: false, error: "No pudimos comunicarnos con WhatsApp. Probá de nuevo en un rato." };
  }

  try {
    await guardarConexionWhatsApp(ctx, { numeroId, token, numero });
  } catch (e) {
    if ((e as { code?: string })?.code === "23505") {
      return { ok: false, error: "Ese número de WhatsApp ya está conectado en otra empresa." };
    }
    console.error("conectarWhatsApp", e);
    return ERROR_MOTOR;
  }
  return { ok: true };
}

export async function desconectarWhatsApp(): Promise<Resultado> {
  const ctx = await contexto();
  if (!ctx) return SIN_SESION;

  if (!(await pausarLasQueUsan(ctx.empresaId, (a) => Boolean(a.requiereWhatsApp)))) return ERROR_GENERAL;

  // El token vive en la credencial de n8n: si no se puede borrar, la conexión
  // sigue figurando para poder reintentar.
  const conexion = await leerConexionWhatsApp(ctx.empresaId);
  try {
    await borrarCredenciales([conexion.credencial]);
  } catch (e) {
    console.error("desconectarWhatsApp (credencial)", e);
    return ERROR_MOTOR;
  }

  const { error } = await supabaseAdmin()
    .from("conexiones")
    .update({ conectada: false, email: null, cuenta_id: null, conectada_el: null, n8n_credencial: null })
    .eq("empresa_id", ctx.empresaId)
    .eq("proveedor", "whatsapp");
  if (error) {
    console.error("desconectarWhatsApp", error);
    return ERROR_GENERAL;
  }
  return { ok: true };
}

/**
 * Conexión simulada, solo cuando no hay inicio de sesión de Instagram
 * configurado. La real pasa por /api/instagram/conectar y /callback.
 */
export async function conectarInstagram(): Promise<Resultado> {
  const ctx = await contexto();
  if (!ctx) return SIN_SESION;
  if (instagramConfigurado) {
    return { ok: false, error: "Para conectar tu cuenta, usá el botón «Conectar Instagram»." };
  }
  return { ok: false, error: "La conexión con Instagram todavía no está disponible." };
}

export async function desconectarInstagram(): Promise<Resultado> {
  const ctx = await contexto();
  if (!ctx) return SIN_SESION;

  if (!(await pausarLasQueUsan(ctx.empresaId, (a) => Boolean(a.requiereInstagram)))) return ERROR_GENERAL;

  // El permiso vive en la credencial de n8n: si no se puede borrar, la
  // conexión sigue figurando para poder reintentar.
  const conexion = await leerConexionInstagram(ctx.empresaId);
  try {
    await borrarCredenciales([conexion.credencial]);
  } catch (e) {
    console.error("desconectarInstagram (credencial)", e);
    return ERROR_MOTOR;
  }

  const { error } = await supabaseAdmin()
    .from("conexiones")
    .update({ conectada: false, email: null, cuenta_id: null, conectada_el: null, n8n_credencial: null, permisos: "" })
    .eq("empresa_id", ctx.empresaId)
    .eq("proveedor", "instagram");
  if (error) {
    console.error("desconectarInstagram", error);
    return ERROR_GENERAL;
  }
  return { ok: true };
}
