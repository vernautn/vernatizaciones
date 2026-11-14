// Verifica que cada empresa vea y toque solo lo suyo (RLS), pegándole directo
// a la API de Supabase como lo haría cualquiera con la clave pública.
//
// Uso: node --env-file=.env.local scripts/probar-rls.mjs
// Necesita en .env.local: PRUEBA_A_EMAIL/CLAVE y PRUEBA_B_EMAIL/CLAVE
// (crealos con scripts/crear-usuario-prueba.mjs). Si alguno no tiene empresa,
// se la crea.

import { createClient } from "@supabase/supabase-js";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const CLAVE = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const opciones = { auth: { persistSession: false, autoRefreshToken: false } };

let fallas = 0;
function chequear(descripcion, ok) {
  console.log(`${ok ? "PASA " : "FALLA"}  ${descripcion}`);
  if (!ok) fallas++;
}

async function sesion(email, clave, nombreEmpresa) {
  const cliente = createClient(URL, CLAVE, opciones);
  const { error } = await cliente.auth.signInWithPassword({ email, password: clave });
  if (error) throw new Error(`No pude ingresar con ${email}: ${error.message}`);
  const { data: perfil } = await cliente.from("perfiles").select("empresa_id").maybeSingle();
  if (!perfil) {
    const { error: e } = await cliente.rpc("crear_empresa", {
      p_nombre: nombreEmpresa,
      p_rubro: "servicios",
      p_herramientas: ["gmail"],
    });
    if (e) throw new Error(`No pude crear la empresa de ${email}: ${e.message}`);
  }
  const { data } = await cliente.from("perfiles").select("empresa_id").single();
  return { cliente, empresaId: data.empresa_id };
}

const a = await sesion(process.env.PRUEBA_A_EMAIL, process.env.PRUEBA_A_CLAVE, "Empresa de prueba A");
const b = await sesion(process.env.PRUEBA_B_EMAIL, process.env.PRUEBA_B_CLAVE, "Empresa de prueba B");
const anonimo = createClient(URL, CLAVE, opciones);

chequear("A y B tienen empresas distintas", a.empresaId !== b.empresaId);

for (const tabla of ["empresas", "perfiles", "automatizaciones_activas", "ejecuciones", "conexiones", "avisos", "actividad", "eventos_pendientes", "copias_planillas", "devoluciones", "indicadores", "pedidos_automatizacion"]) {
  const columna = tabla === "empresas" ? "id" : tabla === "perfiles" ? "empresa_id" : "empresa_id";
  const { data, error } = await b.cliente.from(tabla).select("*");
  const ajenas = (data ?? []).filter((fila) => fila[columna] !== b.empresaId);
  chequear(`B lee ${tabla} y no ve filas de otra empresa`, !error && ajenas.length === 0);

  const { data: delAnonimo } = await anonimo.from(tabla).select("*");
  chequear(`Sin sesión no se lee nada de ${tabla}`, (delAnonimo ?? []).length === 0);
}

const { data: pedidosVistosPorA } = await a.cliente.from("pedidos_automatizacion").select("empresa_id");
chequear("A no ve los pedidos de automatizaciones de B", (pedidosVistosPorA ?? []).every((p) => p.empresa_id === a.empresaId));
const { error: errorPedido } = await b.cliente
  .from("pedidos_automatizacion")
  .insert({ empresa_id: b.empresaId, texto: "Pedido salteando al servidor" });
chequear("B no puede crear pedidos salteando al servidor (límites)", Boolean(errorPedido));

const { data: empresaDeA } = await b.cliente.from("empresas").select("*").eq("id", a.empresaId);
chequear("B no puede leer la empresa de A aunque pida su id", (empresaDeA ?? []).length === 0);

const { error: errorAviso } = await b.cliente
  .from("avisos")
  .insert({ empresa_id: a.empresaId, slug: "alerta-stock-bajo" });
chequear("B no puede crear avisos a nombre de A", Boolean(errorAviso));

const { error: errorUpdate } = await b.cliente
  .from("automatizaciones_activas")
  .update({ estado: "pausada" })
  .eq("empresa_id", a.empresaId);
chequear("B no puede modificar automatizaciones (solo el servidor)", Boolean(errorUpdate));

const { error: errorInsert } = await b.cliente
  .from("automatizaciones_activas")
  .insert({ empresa_id: b.empresaId, tipo: "resumen-diario" });
chequear("B no puede activar automatizaciones salteando al servidor", Boolean(errorInsert));

const { error: errorEjecucion } = await b.cliente.from("ejecuciones").insert({
  automatizacion_id: "00000000-0000-0000-0000-000000000000",
  empresa_id: b.empresaId,
  resultado: "ok",
});
chequear("B no puede inventar ejecuciones en el historial", Boolean(errorEjecucion));

const { error: errorActividad } = await b.cliente
  .from("actividad")
  .insert({ empresa_id: b.empresaId, accion: "activo", detalle: "Inventado" });
chequear("B no puede inventar cambios en el registro de actividad", Boolean(errorActividad));

const { error: errorEvento } = await b.cliente.from("eventos_pendientes").insert({
  empresa_id: b.empresaId,
  automatizacion_id: "00000000-0000-0000-0000-000000000000",
  origen: "formulario",
  datos: {},
});
chequear("B no puede inventar eventos pendientes", Boolean(errorEvento));

const { error: errorCopia } = await b.cliente.from("copias_planillas").insert({
  automatizacion_id: "00000000-0000-0000-0000-000000000000",
  empresa_id: b.empresaId,
  planilla_id: "x",
  copia_id: "y",
});
chequear("B no puede inventar copias de seguridad", Boolean(errorCopia));

const { error: errorDevolucion } = await b.cliente.from("devoluciones").insert({
  empresa_id: b.empresaId,
  automatizacion_id: "00000000-0000-0000-0000-000000000000",
  pago_id: "1",
  monto: 1,
  monto_pago: 1,
});
chequear("B no puede pedir devoluciones salteando al servidor", Boolean(errorDevolucion));

const { error: errorAprobar } = await b.cliente.from("devoluciones").update({ estado: "en_curso" }).eq("empresa_id", b.empresaId);
chequear("B no puede aprobar devoluciones salteando al servidor", Boolean(errorAprobar));

// La bandeja de mensajes: cada empresa ve solo sus conversaciones y las marca atendidas por el servidor.
const { data: mensajesDeA } = await b.cliente.from("mensajes").select("id").eq("empresa_id", a.empresaId);
chequear("B no ve los mensajes de A", (mensajesDeA ?? []).length === 0);
const { error: errorAtendido } = await b.cliente
  .from("mensajes")
  .update({ atendido_el: new Date().toISOString() })
  .eq("empresa_id", b.empresaId);
chequear("B no puede marcar mensajes atendidos salteando al servidor", Boolean(errorAtendido));

// La baja de los mails promocionales: cada empresa ve solo sus suscripciones y no las cambia salteando al servidor.
const { data: suscripcionesDeA } = await b.cliente.from("suscripciones").select("id").eq("empresa_id", a.empresaId);
chequear("B no ve las suscripciones de A", (suscripcionesDeA ?? []).length === 0);
const { error: errorBaja } = await b.cliente.from("suscripciones").update({ baja_el: null }).eq("empresa_id", b.empresaId);
chequear("B no puede cambiar las bajas salteando al servidor", Boolean(errorBaja));

// Los números del negocio: cada empresa ve solo los suyos y no los puede inventar (los guarda el servidor).
const { error: errorIndicadores } = await b.cliente.from("indicadores").insert({
  empresa_id: b.empresaId,
  automatizacion_id: "00000000-0000-0000-0000-000000000000",
  fecha: "2026-01-01",
  datos: {},
});
chequear("B no puede inventar indicadores", Boolean(errorIndicadores));

const { data: mantenimiento } = await b.cliente.from("mantenimiento").select("*");
chequear("B no lee las marcas del mantenimiento", (mantenimiento ?? []).length === 0);

const { error: errorConexion } = await b.cliente
  .from("conexiones")
  .update({ conectada: true })
  .eq("empresa_id", b.empresaId);
chequear("B no puede marcar Google como conectado salteando al servidor", Boolean(errorConexion));

const { error: errorMercadoPago } = await b.cliente
  .from("conexiones")
  .insert({ empresa_id: b.empresaId, proveedor: "mercadopago", conectada: true, n8n_credencial: "inventada" });
chequear("B no puede conectar Mercado Pago salteando al servidor", Boolean(errorMercadoPago));

const { error: errorSegunda } = await b.cliente.rpc("crear_empresa", {
  p_nombre: "Otra",
  p_rubro: "otro",
  p_herramientas: [],
});
chequear("Un usuario no puede crear una segunda empresa", Boolean(errorSegunda));

const { error: errorAnonRpc } = await anonimo.rpc("crear_empresa", {
  p_nombre: "Anónima",
  p_rubro: "otro",
  p_herramientas: [],
});
chequear("Sin sesión no se puede crear una empresa", Boolean(errorAnonRpc));

console.log(fallas === 0 ? "\nTodo bien: cada empresa ve solo lo suyo." : `\n${fallas} chequeo(s) fallaron.`);
process.exit(fallas === 0 ? 0 : 1);
