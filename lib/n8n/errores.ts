import type { SlugAutomatizacion } from "@/lib/datos/tipos";

/*
  Lo que ve la empresa en el Historial cuando falla un paso de una
  automatización. El workflow de errores manda el nombre del paso (el nodo de
  n8n) y el mensaje de error; los que empiezan con "vz: " los escribió la
  plantilla pensando en el usuario y se muestran tal cual. Los demás se
  traducen por automatización y paso (distintas plantillas repiten nombres).
*/

const VOLVER_A_CONECTAR = "Si sigue pasando, volvé a conectar tu cuenta de Google en Conexiones.";

const POR_AUTOMATIZACION: Partial<Record<SlugAutomatizacion, Record<string, string>>> = {
  "resumen-diario": {
    "Leer planillas": `No pudimos abrir tus planillas. Revisá que los links estén bien y que la cuenta de Google conectada pueda verlas. ${VOLVER_A_CONECTAR}`,
    "Escribir el resumen con IA":
      "No pudimos escribir el resumen con IA. Vamos a volver a intentarlo en la próxima ejecución.",
    "Mandar el mail": "No pudimos mandar el mail. Revisá que tu cuenta de Google siga conectada.",
  },

  // Los errores de cada factura los arma la plantilla.
  "facturas-a-planilla": {
    "Buscar facturas en Gmail":
      "No pudimos revisar tus mails. Volvé a conectar tu cuenta de Google en Conexiones.",
    "Leer la planilla de gastos":
      "No pudimos abrir tu planilla de gastos. Revisá que el link esté bien y que la cuenta de Google conectada pueda editarla.",
    "Leer los encabezados":
      "No pudimos leer tu planilla de gastos. Revisá que el link esté bien y que la cuenta de Google conectada pueda editarla.",
    "Buscar las carpetas en Drive":
      "No pudimos abrir la carpeta de facturas en tu Google Drive. Volvé a conectar tu cuenta de Google en Conexiones.",
    "Crear la carpeta Facturas":
      "No pudimos crear la carpeta de facturas en tu Google Drive. Volvé a conectar tu cuenta de Google en Conexiones.",
    "Crear la carpeta del mes":
      "No pudimos crear la carpeta del mes en tu Google Drive. Volvé a conectar tu cuenta de Google en Conexiones.",
    "Leer el mail": `No pudimos abrir un mail con factura. ${VOLVER_A_CONECTAR}`,
    "Bajar el PDF": `No pudimos bajar el PDF de un mail con factura. ${VOLVER_A_CONECTAR}`,
  },

  // Si falla la planilla, la plantilla lo anota sola (el contacto no se pierde).
  "seguimiento-clientes": {
    "Avisar al vendedor": `Llegó un cliente nuevo pero no pudimos avisarle al vendedor. ${VOLVER_A_CONECTAR}`,

    "Mandar la bienvenida": `Llegó un cliente nuevo y le avisamos al vendedor, pero no pudimos mandarle la bienvenida. ${VOLVER_A_CONECTAR}`,
  },

  "recordatorio-cobros": {
    "Leer la planilla de facturas":
      "No pudimos abrir tu planilla de facturas pendientes. Revisá que el link esté bien y que la cuenta de Google conectada pueda editarla.",
    "Leer las facturas pendientes":
      "No pudimos leer tu planilla de facturas pendientes. Revisá que el link esté bien y que la cuenta de Google conectada pueda editarla.",
    "Anotar los recordatorios":
      "Mandamos los recordatorios pero no pudimos anotarlos en tu planilla, así que mañana se podrían repetir. Revisá que la cuenta de Google conectada pueda editarla.",
    "Avisarte de las impagas": `No pudimos mandarte el aviso de facturas impagas. ${VOLVER_A_CONECTAR}`,
  },

  // Si falla la planilla o el comprobante de un pago, lo anota la plantilla.
  "pago-mercadopago-venta": {
    "Buscar los pagos":
      "No pudimos ver los pagos de tu cuenta de Mercado Pago. Lo volvemos a intentar en 5 minutos; si sigue pasando, volvé a conectar tu cuenta de Mercado Pago en Conexiones.",
    "Leer la planilla de ventas":
      "No pudimos abrir tu planilla de ventas. Revisá que el link esté bien y que la cuenta de Google conectada pueda editarla. Lo volvemos a intentar en 5 minutos.",
    "Leer los encabezados":
      "No pudimos leer tu planilla de ventas. Revisá que el link esté bien y que la cuenta de Google conectada pueda editarla. Lo volvemos a intentar en 5 minutos.",
  },

  "alerta-stock-bajo": {
    "Leer la planilla de stock":
      "No pudimos abrir tu planilla de stock. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
    "Leer el stock":
      "No pudimos leer tu planilla de stock. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
    "Mandar el aviso": `Había productos para reponer pero no pudimos mandarte el aviso. ${VOLVER_A_CONECTAR}`,
  },

  // Si fallan la IA o el envío por WhatsApp, la plantilla te avisa por mail.
  "respuestas-ia-mensajes": {
    "Avisarte por mail": `Un cliente te escribió por WhatsApp, pero no pudimos mandarte el aviso por mail. ${VOLVER_A_CONECTAR}`,
  },

  "respuestas-ia-instagram": {
    "Avisarte por mail": `Un cliente te escribió por Instagram, pero no pudimos mandarte el aviso por mail. ${VOLVER_A_CONECTAR}`,
  },

  "respuestas-ia-messenger": {
    "Avisarte por mail": `Un cliente te escribió por Facebook, pero no pudimos mandarte el aviso por mail. ${VOLVER_A_CONECTAR}`,
  },

  "saludo-cumpleanos": {
    "Leer la planilla de clientes": "No pudimos abrir tu planilla de clientes. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
    "Leer los clientes": "No pudimos abrir tu planilla de clientes. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
  },
  "pedido-resena": {
    "Leer la planilla de ventas": "No pudimos abrir tu planilla de ventas. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
    "Leer las ventas": "No pudimos abrir tu planilla de ventas. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
  },
  "recordatorio-turnos": {
    "Leer la planilla de turnos": "No pudimos abrir tu planilla de turnos. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
    "Leer los turnos": "No pudimos abrir tu planilla de turnos. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
  },
  "clientes-inactivos": {
    "Leer la planilla de ventas": "No pudimos abrir tu planilla de ventas. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
    "Leer las ventas": "No pudimos abrir tu planilla de ventas. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
    "Avisarte": `No pudimos mandarte la lista de clientes que dejaron de comprar. ${VOLVER_A_CONECTAR}`,
  },
  "vencimientos-proveedores": {
    "Leer la planilla de gastos": "No pudimos abrir tu planilla de gastos. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
    "Leer los gastos": "No pudimos abrir tu planilla de gastos. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
    "Avisarte": `No pudimos mandarte el aviso de vencimientos. ${VOLVER_A_CONECTAR}`,
  },
  "reporte-semanal-ventas": {
    "Leer la planilla de ventas": "No pudimos abrir tu planilla de ventas. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
    "Leer las ventas": "No pudimos abrir tu planilla de ventas. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
    "Mandar el reporte": `No pudimos mandarte el reporte semanal. ${VOLVER_A_CONECTAR}`,
  },
  "resumen-mensual-mercadopago": {
    "Buscar los pagos del mes":
      "No pudimos ver los pagos de tu cuenta de Mercado Pago. Si sigue pasando, volvé a conectarla en Conexiones.",
    "Mandar el resumen": `No pudimos mandarte el resumen de Mercado Pago. ${VOLVER_A_CONECTAR}`,
  },
  "aviso-venta-grande": {
    "Buscar los pagos":
      "No pudimos ver los pagos de tu cuenta de Mercado Pago. Lo volvemos a intentar en 5 minutos; si sigue pasando, volvé a conectarla en Conexiones.",
  },
  "consultas-sin-compra": {
    "Leer las planillas":
      "No pudimos abrir tu planilla de contactos o la de ventas. Revisá que los links estén bien y que la cuenta de Google conectada pueda verlas.",
    "Avisar al vendedor": `No pudimos mandarte la lista de consultas sin compra. ${VOLVER_A_CONECTAR}`,
  },
  // Si fallan el calendario o los mails de un turno, lo anota la plantilla (el turno igual queda).
  "reserva-turnos": {
    "Leer la planilla de turnos":
      "No pudimos abrir tu planilla de turnos, así que tu página de reservas no puede mostrar horarios. Revisá que el link esté bien y que la cuenta de Google conectada pueda editarla.",
    "Leer los turnos":
      "No pudimos leer tu planilla de turnos, así que tu página de reservas no puede mostrar horarios. Revisá que el link esté bien y que la cuenta de Google conectada pueda editarla.",
    "Leer tu calendario": `No pudimos ver tu Google Calendar, así que tu página de reservas no puede mostrar horarios. Entrá a la configuración de «Reserva de turnos» y fijate si te pide «Dar permisos». ${VOLVER_A_CONECTAR}`,
    "Anotar el turno":
      "Un cliente quiso reservar un turno pero no pudimos anotarlo en tu planilla, así que no quedó reservado. Revisá que la cuenta de Google conectada pueda editarla.",
  },
  "copia-planillas": {
    "Leer la planilla": `No pudimos leer tus planillas para copiarlas. ${VOLVER_A_CONECTAR}`,
    "Preparar la copia": `No pudimos leer tus planillas para copiarlas. ${VOLVER_A_CONECTAR}`,
  },
  "revision-planillas": {
    "Avisarte": `Encontramos problemas en tus planillas, pero no pudimos mandarte el aviso. ${VOLVER_A_CONECTAR}`,
  },
  "conciliacion-mercadopago": {
    "Leer la planilla de ventas": "No pudimos abrir tu planilla de ventas. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
    "Leer las ventas": "No pudimos leer tu planilla de ventas. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
    "Buscar los pagos": "No pudimos ver los pagos de tu cuenta de Mercado Pago. Si sigue pasando, volvé a conectarla en Conexiones.",
    "Mandarte la conciliación": `Hicimos la conciliación pero no pudimos mandártela. ${VOLVER_A_CONECTAR}`,
  },
  "pagos-no-completados": {
    "Buscar los pagos": "No pudimos ver los pagos de tu cuenta de Mercado Pago. Lo volvemos a intentar en media hora; si sigue pasando, volvé a conectarla en Conexiones.",
  },
  "control-pagos": {
    "Buscar los pagos": "No pudimos ver los pagos de tu cuenta de Mercado Pago. Lo volvemos a intentar en media hora; si sigue pasando, volvé a conectarla en Conexiones.",
    "Buscar los contracargos": "No pudimos ver los contracargos de tu cuenta de Mercado Pago. Lo volvemos a intentar en media hora.",
    "Buscar los reclamos": "No pudimos ver los reclamos de tu cuenta de Mercado Pago. Lo volvemos a intentar en media hora.",
    "Avisarte": `Encontramos pagos para revisar pero no pudimos mandarte el aviso: lo volvemos a intentar. ${VOLVER_A_CONECTAR}`,
  },
  "devoluciones-mercadopago": {
    "Buscar las devoluciones": "No pudimos ver las devoluciones de tu cuenta de Mercado Pago. Lo volvemos a intentar en una hora; si sigue pasando, volvé a conectarla en Conexiones.",
  },
  "suscripciones-mercadopago": {
    "Buscar las suscripciones": "No pudimos ver las suscripciones de tu cuenta de Mercado Pago. Lo volvemos a intentar en una hora; si sigue pasando, volvé a conectarla en Conexiones.",
    "Buscar los cobros rechazados": "No pudimos ver los cobros de tu cuenta de Mercado Pago. Lo volvemos a intentar en una hora.",
  },
  "recompra": {
    "Leer la planilla de ventas": "No pudimos abrir tu planilla de ventas. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
    "Leer las ventas": "No pudimos leer tu planilla de ventas. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
  },
  "venta-cruzada": {
    "Leer la planilla de ventas": "No pudimos abrir tu planilla de ventas. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
    "Leer las ventas": "No pudimos leer tu planilla de ventas. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
    "Mandarte las ideas": `Encontramos ideas de venta cruzada pero no pudimos mandártelas. ${VOLVER_A_CONECTAR}`,
  },
  "presupuestos": {
    "Leer la planilla de presupuestos":
      "No pudimos abrir tu planilla de presupuestos. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
    "Leer los presupuestos":
      "No pudimos leer tu planilla de presupuestos. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
    "Leer la lista de precios":
      "No pudimos abrir tu lista de precios. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
    "Anotar la respuesta":
      "Un cliente quiso responder un presupuesto pero no pudimos anotarlo en tu planilla (le pedimos que pruebe de nuevo). Revisá que la cuenta de Google conectada pueda editarla.",
    "Pedir los links": "No pudimos armar los links de los presupuestos. Lo volvemos a intentar en la próxima vuelta.",
  },
  "referidos": {
    "Leer las planillas":
      "No pudimos abrir tu planilla de ventas o la de contactos. Revisá que los links estén bien y que la cuenta de Google conectada pueda verlas.",
    "Avisarte": `Encontramos recomendaciones que terminaron en venta, pero no pudimos mandarte el aviso. ${VOLVER_A_CONECTAR}`,
  },
  "links-pago": {
    "Leer la planilla de cobros":
      "No pudimos abrir tu planilla de cobros. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
    "Leer los cobros":
      "No pudimos leer tu planilla de cobros. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
  },
  "pedidos": {
    "Leer la planilla de pedidos":
      "No pudimos abrir tu planilla de pedidos. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
    "Leer los pedidos":
      "No pudimos leer tu planilla de pedidos. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
  },
  "cambios-devoluciones": {
    "Leer la planilla de solicitudes":
      "No pudimos abrir tu planilla de cambios y devoluciones. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
    "Leer las solicitudes":
      "No pudimos leer tu planilla de cambios y devoluciones. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
  },
  "ordenes-compra": {
    "Leer las planillas":
      "No pudimos abrir alguna de tus planillas (stock, órdenes o ventas). Revisá que los links estén bien y que la cuenta de Google conectada pueda verlas.",
  },
  "rentabilidad": {
    "Leer las planillas":
      "No pudimos abrir tu planilla de ventas o la de costos. Revisá que los links estén bien y que la cuenta de Google conectada pueda verlas.",
    "Mandarte el reporte": `Calculamos la rentabilidad, pero no pudimos mandarte el reporte. ${VOLVER_A_CONECTAR}`,
  },
  "reclamos": {
    "Leer la planilla de reclamos":
      "No pudimos abrir tu planilla de reclamos. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
    "Leer los reclamos":
      "No pudimos leer tu planilla de reclamos. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
  },
  "servicios-periodicos": {
    "Leer la planilla de turnos":
      "No pudimos abrir tu planilla de turnos. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
    "Leer los turnos":
      "No pudimos leer tu planilla de turnos. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
  },
  "campanias": {
    "Leer las planillas":
      "No pudimos abrir tu planilla de campañas o tu lista de clientes. Revisá que los links estén bien y que la cuenta de Google conectada pueda verlas.",
  },
  "etapas-cliente": {
    "Leer la planilla de ventas":
      "No pudimos abrir tu planilla de ventas. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
    "Leer las ventas":
      "No pudimos leer tu planilla de ventas. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
  },
  "contenido-redes": {
    "Leer las planillas":
      "No pudimos abrir tu planilla de publicaciones o la de productos. Revisá que los links estén bien y que la cuenta de Google conectada pueda verlas.",
  },
  "respuestas-resenas": {
    "Leer la planilla de reseñas":
      "No pudimos abrir tu planilla de reseñas. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
    "Leer las reseñas":
      "No pudimos leer tu planilla de reseñas. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
  },
  "programa-puntos": {
    "Leer las planillas":
      "No pudimos abrir tu planilla de ventas o la de puntos. Revisá que los links estén bien y que la cuenta de Google conectada pueda verlas.",
  },
  "control-gastos": {
    "Leer las planillas":
      "No pudimos abrir alguna de tus planillas (la de gastos, la de órdenes de compra, la de precios o la de presupuesto). Revisá que los links estén bien y que la cuenta de Google conectada pueda verlas.",
    "Avisarte": "No pudimos mandarte el aviso del control de gastos. Lo volvemos a intentar mañana.",
  },
  "pagos-proveedores": {
    "Leer la planilla de gastos":
      "No pudimos abrir tu planilla de gastos. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
    "Anotar en la planilla":
      "No pudimos anotar en tu planilla de gastos lo que se decidió desde el link (quedó sin anotar: hay que volver a hacerlo). Revisá que la cuenta de Google conectada pueda editarla.",
    "Mandar los avisos": "No pudimos mandar los avisos de pagos a proveedores. Lo volvemos a intentar en la próxima vuelta.",
  },
  "vencimientos-documentos": {
    "Leer la planilla de documentos":
      "No pudimos abrir tu planilla de documentos. Revisá que el link esté bien y que la cuenta de Google conectada pueda verla.",
    "Mandar los avisos": "No pudimos mandar los avisos de vencimientos. Lo volvemos a intentar mañana.",
  },
  "tareas-equipo": {
    "Leer las planillas":
      "No pudimos abrir tu planilla de pendientes o la del equipo. Revisá que los links estén bien y que la cuenta de Google conectada pueda verlas.",
    "Mandar los avisos": "No pudimos mandar los avisos de tareas. Lo volvemos a intentar en la próxima vuelta.",
  },
  "equipo": {
    "Leer las planillas":
      "No pudimos abrir tu planilla del equipo, la de ausencias o la de pendientes. Revisá que los links estén bien y que la cuenta de Google conectada pueda verlas.",
    "Avisarte": "No pudimos mandarte las novedades de tu equipo. Lo volvemos a intentar mañana.",
  },
  "indicadores": {
    "Leer las planillas":
      "No pudimos abrir tu planilla de ventas, la de gastos o la de costos. Revisá que los links estén bien y que la cuenta de Google conectada pueda verlas.",
    "Avisarte": "No pudimos mandarte el aviso de tus indicadores. Lo volvemos a intentar mañana.",
  },
  "precios-dolar": {
    "Pedir la cotización": "No pudimos ver la cotización del dólar (la fuente no respondió). Lo volvemos a intentar en la próxima vuelta: tus precios quedan como estaban.",
    "Leer las planillas": "No pudimos abrir tu planilla de precios. Revisá que el link esté bien y que la cuenta de Google conectada pueda editarla.",
    "Escribir los precios": "No pudimos escribir los precios nuevos en tu planilla. Revisá que la cuenta de Google conectada pueda editarla. Lo volvemos a intentar en la próxima vuelta.",
    "Mandarte el aviso": `Actualizamos tus precios, pero no pudimos mandarte el aviso por mail. ${VOLVER_A_CONECTAR}`,
  },
  "preguntas-mercadolibre": {
    "Buscar las preguntas": "No pudimos ver las preguntas de tu cuenta de Mercado Libre. Lo volvemos a intentar en 10 minutos; si sigue pasando, volvé a conectar tu cuenta en Conexiones.",
    "Mandarte las preguntas": `Había preguntas de Mercado Libre para responder, pero no pudimos mandarte el mail. Respondelas desde Mercado Libre. ${VOLVER_A_CONECTAR}`,
  },
  "ventas-mercadolibre": {
    "Buscar las ventas": "No pudimos ver las ventas de tu cuenta de Mercado Libre. Lo volvemos a intentar en 15 minutos; si sigue pasando, volvé a conectar tu cuenta en Conexiones.",
    "Leer las planillas": "No pudimos abrir tu planilla de ventas. Revisá que el link esté bien y que la cuenta de Google conectada pueda editarla. Las ventas se cargan en la próxima vuelta.",
    "Cargar en la planilla": "No pudimos cargar las ventas de Mercado Libre en tu planilla. Revisá que la cuenta de Google conectada pueda editarla. Lo volvemos a intentar en 15 minutos (no se pierde ninguna).",
  },
  "publicar-instagram": {
    "Leer las planillas": "No pudimos abrir tu planilla de publicaciones. Revisá que el link esté bien y que la cuenta de Google conectada pueda editarla. Lo volvemos a intentar en 15 minutos.",
    "Avisarte": `No pudimos mandarte el aviso de tus publicaciones en Instagram. ${VOLVER_A_CONECTAR}`,
  },
  "publicar-facebook": {
    "Leer las planillas": "No pudimos abrir tu planilla de publicaciones. Revisá que el link esté bien y que la cuenta de Google conectada pueda editarla. Lo volvemos a intentar en 15 minutos.",
    "Avisarte": `No pudimos mandarte el aviso de tus publicaciones en Facebook. ${VOLVER_A_CONECTAR}`,
  },
  "aviso-problemas": {
    "Avisarte": `Encontramos cosas para revisar en tus automatizaciones, pero no pudimos mandarte el aviso. ${VOLVER_A_CONECTAR}`,
  },
  "lista-clientes": {
    "Leer las planillas":
      "No pudimos abrir alguna de tus planillas (la de la lista de clientes, la de contactos o la de ventas). Revisá que los links estén bien y que la cuenta de Google conectada pueda verlas.",
    "Contactos de los mensajes": "No pudimos ver quiénes te escribieron por WhatsApp, Instagram o Facebook. Lo volvemos a intentar en una hora.",
    "Actualizar la lista":
      "No pudimos actualizar tu lista de clientes. Revisá que la cuenta de Google conectada pueda editar la planilla. Lo volvemos a intentar en una hora.",
    "Agregar los clientes nuevos":
      "No pudimos agregar los clientes nuevos a tu lista. Revisá que la cuenta de Google conectada pueda editar la planilla. Lo volvemos a intentar en una hora.",
  },
};

/*
  Cuando Google, Mercado Pago o Mercado Libre dejan de renovar el permiso (lo revocaron,
  cambió la contraseña o venció), n8n 2.x falla con «The credential "<nombre>"
  needs to be reconnected». El nombre lo pone lib/n8n/credenciales.ts y dice de
  qué cuenta es.
*/
const CREDENCIAL_VENCIDA = /The credential "([^"]+)" needs to be reconnected/;

export type CuentaQueVence = "google" | "mercadopago" | "mercadolibre" | CuentaDeMeta;

/**
  Las cuentas de Meta no fallan con «needs to be reconnected» (n8n no renueva
  sus tokens): cuando Meta responde 190 (permiso inválido o vencido), el nodo
  Code que arma el Historial lo manda en `cuenta_vencida`.
*/
export type CuentaDeMeta = "whatsapp" | "instagram" | "messenger";

/** La cuenta que hay que volver a conectar, si el error es ese. */
export function cuentaVencida(error: string): CuentaQueVence | null {
  const nombre = error.match(CREDENCIAL_VENCIDA)?.[1] ?? "";
  if (/^(Google Sheets|Gmail|Google Drive|Google Calendar) · /.test(nombre)) return "google";
  if (nombre.startsWith("Mercado Pago · ")) return "mercadopago";
  if (nombre.startsWith("Mercado Libre · ")) return "mercadolibre";
  return null;
}

/** Nombre de cada cuenta para los avisos. */
export const NOMBRE_CUENTA: Record<CuentaQueVence, string> = {
  google: "Google",
  mercadopago: "Mercado Pago",
  mercadolibre: "Mercado Libre",
  whatsapp: "WhatsApp",
  instagram: "Instagram",
  messenger: "Facebook",
};

export const DETALLE_CUENTA_VENCIDA: Record<CuentaQueVence, string> = {
  whatsapp:
    "Tu cuenta de WhatsApp se desconectó: Meta dejó de aceptar el permiso que nos diste. Cargá un token nuevo en Conexiones (WhatsApp → Cambiar datos).",
  instagram:
    "Tu cuenta de Instagram se desconectó: Meta dejó de darnos permiso para usarla. Volvé a conectarla en Conexiones y todo sigue funcionando como antes.",
  messenger:
    "Tu página de Facebook se desconectó: Meta dejó de darnos permiso para usarla. Volvé a conectarla en Conexiones y todo sigue funcionando como antes.",
  mercadolibre:
    "Tu cuenta de Mercado Libre se desconectó: Mercado Libre dejó de darnos permiso para usarla. Volvé a conectarla en Conexiones y todo sigue funcionando como antes.",
  google:
    "Tu cuenta de Google se desconectó: Google dejó de darnos permiso para usarla. Volvé a conectarla en Conexiones y todo sigue funcionando como antes.",
  mercadopago:
    "Tu cuenta de Mercado Pago se desconectó: Mercado Pago dejó de darnos permiso para usarla. Volvé a conectarla en Conexiones y todo sigue funcionando como antes.",
};

/*
  Con drive.file, Google responde 404 («Requested entity was not found») o 403
  a una planilla que la empresa no eligió con el selector de Google Drive (o
  con un link equivocado). Se reconoce por el paso (los que leen o escriben
  planillas lo dicen en el nombre) o por la dirección de la API de Sheets.
*/
const SIN_ACCESO = /Requested entity was not found|could not be found|caller does not have permission|PERMISSION_DENIED|Forbidden|\b40[34]\b/i;
const DETALLE_SIN_ACCESO =
  "No pudimos abrir una de tus planillas. Entrá a la configuración, tocá «Elegir en Google Drive» en cada planilla y confirmala (solo podemos abrir las que elegís). Si ya lo hiciste, revisá que el link sea el correcto.";

export function planillaSinAcceso(paso: string, error: string) {
  const esPlanilla = /planilla/i.test(paso) || /sheets\.googleapis\.com/.test(error);
  return esPlanilla && SIN_ACCESO.test(error);
}

export function detalleDeError(tipo: string, paso: string, error: string) {
  const vencida = cuentaVencida(error);
  if (vencida) return DETALLE_CUENTA_VENCIDA[vencida];
  // n8n agrega al final de los errores de un nodo Code algo como " [line 12]".
  const propio = error.match(/^vz: ([\s\S]*?)(?:\s*\[line \d+[^\]]*\])?$/);
  if (propio) return propio[1].trim();
  if (planillaSinAcceso(paso, error)) return DETALLE_SIN_ACCESO;
  return (
    POR_AUTOMATIZACION[tipo as SlugAutomatizacion]?.[paso] ?? `No se pudo completar el paso «${paso}».`
  );
}
