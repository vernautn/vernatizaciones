import "server-only";
import type { AutomatizacionCatalogo } from "@/lib/catalogo";
import { idDeCarpeta, idDePlanilla, separarEmails } from "@/lib/catalogo/validacion";
import type { ConfigAutomatizacion } from "@/lib/datos/tipos";
import { conRespuestaJson } from "./respuesta-json";
import alertaStockBajo from "@/n8n/templates/alerta-stock-bajo.json";
import avisoProblemas from "@/n8n/templates/aviso-problemas.json";
import avisoVentaGrande from "@/n8n/templates/aviso-venta-grande.json";
import avisarErrores from "@/n8n/templates/avisar-errores.json";
import clientesInactivos from "@/n8n/templates/clientes-inactivos.json";
import consultasSinCompra from "@/n8n/templates/consultas-sin-compra.json";
import copiaPlanillas from "@/n8n/templates/copia-planillas.json";
import facturasAPlanilla from "@/n8n/templates/facturas-a-planilla.json";
import listaClientes from "@/n8n/templates/lista-clientes.json";
import mantenimiento from "@/n8n/templates/mantenimiento.json";
import pagoMercadoPagoVenta from "@/n8n/templates/pago-mercadopago-venta.json";
import pedidoResena from "@/n8n/templates/pedido-resena.json";
import recordatorioCobros from "@/n8n/templates/recordatorio-cobros.json";
import recordatorioTurnos from "@/n8n/templates/recordatorio-turnos.json";
import reporteSemanalVentas from "@/n8n/templates/reporte-semanal-ventas.json";
import reservaTurnos from "@/n8n/templates/reserva-turnos.json";
import revisionPlanillas from "@/n8n/templates/revision-planillas.json";
import respuestasIAInstagram from "@/n8n/templates/respuestas-ia-instagram.json";
import respuestasIAMessenger from "@/n8n/templates/respuestas-ia-messenger.json";
import respuestasIAMensajes from "@/n8n/templates/respuestas-ia-mensajes.json";
import resumenDiario from "@/n8n/templates/resumen-diario.json";
import resumenMensualMercadoPago from "@/n8n/templates/resumen-mensual-mercadopago.json";
import saludoCumpleanos from "@/n8n/templates/saludo-cumpleanos.json";
import seguimientoClientes from "@/n8n/templates/seguimiento-clientes.json";
import vencimientosProveedores from "@/n8n/templates/vencimientos-proveedores.json";
import conciliacionMercadoPago from "@/n8n/templates/conciliacion-mercadopago.json";
import pagosNoCompletados from "@/n8n/templates/pagos-no-completados.json";
import controlPagos from "@/n8n/templates/control-pagos.json";
import devolucionesMercadoPago from "@/n8n/templates/devoluciones-mercadopago.json";
import suscripcionesMercadoPago from "@/n8n/templates/suscripciones-mercadopago.json";
import recompra from "@/n8n/templates/recompra.json";
import ventaCruzada from "@/n8n/templates/venta-cruzada.json";
import presupuestos from "@/n8n/templates/presupuestos.json";
import referidos from "@/n8n/templates/referidos.json";
import linksPago from "@/n8n/templates/links-pago.json";
import pedidos from "@/n8n/templates/pedidos.json";
import cambiosDevoluciones from "@/n8n/templates/cambios-devoluciones.json";
import ordenesCompra from "@/n8n/templates/ordenes-compra.json";
import rentabilidad from "@/n8n/templates/rentabilidad.json";
import reclamos from "@/n8n/templates/reclamos.json";
import serviciosPeriodicos from "@/n8n/templates/servicios-periodicos.json";
import campanias from "@/n8n/templates/campanias.json";
import etapasCliente from "@/n8n/templates/etapas-cliente.json";
import contenidoRedes from "@/n8n/templates/contenido-redes.json";
import respuestasResenas from "@/n8n/templates/respuestas-resenas.json";
import programaPuntos from "@/n8n/templates/programa-puntos.json";
import controlGastos from "@/n8n/templates/control-gastos.json";
import pagosProveedores from "@/n8n/templates/pagos-proveedores.json";
import vencimientosDocumentos from "@/n8n/templates/vencimientos-documentos.json";
import tareasEquipo from "@/n8n/templates/tareas-equipo.json";
import equipo from "@/n8n/templates/equipo.json";
import indicadores from "@/n8n/templates/indicadores.json";
import preciosDolar from "@/n8n/templates/precios-dolar.json";
import publicarFacebook from "@/n8n/templates/publicar-facebook.json";
import publicarInstagram from "@/n8n/templates/publicar-instagram.json";
import preguntasMercadoLibre from "@/n8n/templates/preguntas-mercadolibre.json";
import ventasMercadoLibre from "@/n8n/templates/ventas-mercadolibre.json";
import type { WorkflowN8n } from "./cliente";

/*
  Las plantillas son workflows exportados de n8n con marcas %%dato%% en los
  valores. Se completan recorriendo el JSON (nunca pegando texto en el JSON
  crudo), así un dato con comillas no puede romperlo.

  Reglas para escribir plantillas:
  - Las marcas van en valores comunes, nunca en expresiones (textos que
    empiezan con "=") ni en el código de un nodo Code: ahí un dato de la
    empresa podría ejecutarse.
  - Si el valor entero es una marca y el dato es un número, queda número.
*/

/** Plantillas disponibles, por el nombre de archivo que figura en el catálogo. */
const plantillas: Record<string, WorkflowN8n> = {
  "resumen-diario.json": resumenDiario,
  "facturas-a-planilla.json": facturasAPlanilla,
  "seguimiento-clientes.json": seguimientoClientes,
  "recordatorio-cobros.json": recordatorioCobros,
  "pago-mercadopago-venta.json": pagoMercadoPagoVenta,
  "alerta-stock-bajo.json": alertaStockBajo,
  "respuestas-ia-mensajes.json": respuestasIAMensajes,
  "respuestas-ia-instagram.json": respuestasIAInstagram,
  "respuestas-ia-messenger.json": respuestasIAMessenger,
  "saludo-cumpleanos.json": saludoCumpleanos,
  "pedido-resena.json": pedidoResena,
  "recordatorio-turnos.json": recordatorioTurnos,
  "clientes-inactivos.json": clientesInactivos,
  "vencimientos-proveedores.json": vencimientosProveedores,
  "reporte-semanal-ventas.json": reporteSemanalVentas,
  "resumen-mensual-mercadopago.json": resumenMensualMercadoPago,
  "aviso-venta-grande.json": avisoVentaGrande,
  "consultas-sin-compra.json": consultasSinCompra,
  "lista-clientes.json": listaClientes,
  "reserva-turnos.json": reservaTurnos,
  "aviso-problemas.json": avisoProblemas,
  "revision-planillas.json": revisionPlanillas,
  "copia-planillas.json": copiaPlanillas,
  "conciliacion-mercadopago.json": conciliacionMercadoPago,
  "pagos-no-completados.json": pagosNoCompletados,
  "control-pagos.json": controlPagos,
  "devoluciones-mercadopago.json": devolucionesMercadoPago,
  "suscripciones-mercadopago.json": suscripcionesMercadoPago,
  "recompra.json": recompra,
  "venta-cruzada.json": ventaCruzada,
  "presupuestos.json": presupuestos,
  "referidos.json": referidos,
  "links-pago.json": linksPago,
  "pedidos.json": pedidos,
  "cambios-devoluciones.json": cambiosDevoluciones,
  "ordenes-compra.json": ordenesCompra,
  "rentabilidad.json": rentabilidad,
  "reclamos.json": reclamos,
  "servicios-periodicos.json": serviciosPeriodicos,
  "campanias.json": campanias,
  "etapas-cliente.json": etapasCliente,
  "contenido-redes.json": contenidoRedes,
  "respuestas-resenas.json": respuestasResenas,
  "programa-puntos.json": programaPuntos,
  "control-gastos.json": controlGastos,
  "pagos-proveedores.json": pagosProveedores,
  "vencimientos-documentos.json": vencimientosDocumentos,
  "tareas-equipo.json": tareasEquipo,
  "equipo.json": equipo,
  "indicadores.json": indicadores,
  "precios-dolar.json": preciosDolar,
  "publicar-instagram.json": publicarInstagram,
  "publicar-facebook.json": publicarFacebook,
  "preguntas-mercadolibre.json": preguntasMercadoLibre,
  "ventas-mercadolibre.json": ventasMercadoLibre,
};

// Todas con «Response Format: JSON» en los nodos HTTP (ver lib/n8n/respuesta-json.ts).
const porArchivo: Record<string, WorkflowN8n> = Object.fromEntries(
  Object.entries(plantillas).map(([archivo, plantilla]) => [archivo, conRespuestaJson(plantilla)]),
);

export const plantillaErrores: WorkflowN8n = conRespuestaJson(avisarErrores as WorkflowN8n);
export const plantillaMantenimiento: WorkflowN8n = conRespuestaJson(mantenimiento as WorkflowN8n);

export function plantillaDe(auto: AutomatizacionCatalogo): WorkflowN8n | undefined {
  return porArchivo[auto.plantillaN8n];
}

export type Valores = Record<string, string | number>;

const MARCA = /%%([\w.]+)%%/g;
const SOLO_MARCA = /^%%([\w.]+)%%$/;

/** La pestaña a la que apunta un link de Google Sheets (#gid=123), o "" si no dice. */
export function gidDePlanilla(url: string) {
  return url.match(/[#?&]gid=(\d+)/)?.[1] ?? "";
}

/**
 * Datos de la configuración de la empresa, con nombres como
 * config.hora, config.hora.numero, config.planillaVentas.id,
 * config.planillaVentas.gid o config.destinatarios.lista.
 */
export function valoresDeConfig(auto: AutomatizacionCatalogo, config: ConfigAutomatizacion): Valores {
  const valores: Valores = {};
  for (const campo of auto.campos) {
    const valor = config[campo.id] ?? "";
    const clave = `config.${campo.id}`;
    valores[clave] = valor;
    const texto = String(valor);
    switch (campo.tipo) {
      case "planilla":
        valores[`${clave}.id`] = idDePlanilla(texto) ?? "";
        valores[`${clave}.gid`] = gidDePlanilla(texto);
        break;
      case "carpeta":
        valores[`${clave}.id`] = idDeCarpeta(texto) ?? "";
        break;
      case "hora":
        valores[`${clave}.numero`] = Number(texto.slice(0, 2));
        break;
      case "emails":
        valores[`${clave}.lista`] = separarEmails(texto).join(",");
        break;
    }
  }
  return valores;
}

/** Completa las marcas de una plantilla. Falla si falta algún dato. */
export function rellenar(plantilla: WorkflowN8n, valores: Valores): WorkflowN8n {
  const faltan = new Set<string>();

  function completar(texto: string): string | number {
    if (!texto.includes("%%")) return texto;
    if (texto.startsWith("=")) {
      throw new Error(`Plantilla inválida: hay una marca dentro de una expresión (${texto.slice(0, 80)})`);
    }
    const sola = texto.match(SOLO_MARCA);
    if (sola) {
      const valor = valores[sola[1]];
      if (valor === undefined) faltan.add(sola[1]);
      else if (typeof valor === "number") return valor;
    }
    const resultado = texto.replace(MARCA, (marca, clave: string) => {
      const valor = valores[clave];
      if (valor === undefined) {
        faltan.add(clave);
        return marca;
      }
      return String(valor);
    });
    // n8n toma como expresión cualquier texto que empiece con "=".
    if (resultado.startsWith("=")) throw new Error("Un dato de la configuración empieza con «=».");
    return resultado;
  }

  function recorrer(valor: unknown): unknown {
    if (typeof valor === "string") return completar(valor);
    if (Array.isArray(valor)) return valor.map(recorrer);
    if (valor && typeof valor === "object") {
      return Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, recorrer(v)]));
    }
    return valor;
  }

  const resultado = recorrer(plantilla) as WorkflowN8n;
  if (faltan.size) throw new Error(`Faltan datos para la plantilla: ${[...faltan].join(", ")}`);
  return resultado;
}
