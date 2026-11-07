import type { AutomatizacionCatalogo, CampoConfig, ProximamenteCatalogo } from "./tipos";

/*
  Catálogo de automatizaciones. Vive en el código: para sumar una nueva,
  se agrega acá, se crea su plantilla en /n8n/templates y listo.
*/

/** Opcional: anotar una tarea en la planilla de pendientes (la misma que lee el Resumen diario). */
function campoPendientes(para: string): CampoConfig {
  return {
    id: "planillaPendientes",
    tipo: "planilla",
    etiqueta: "Planilla de pendientes",
    ayuda: `Si pegás el link, se anota una tarea ${para}. Puede ser la planilla de pendientes del Resumen diario: así también la ves en el resumen.`,
    placeholder: "https://docs.google.com/spreadsheets/d/…",
    requerido: false,
    modelo: { archivo: "pendientes.csv", columnas: ["Fecha", "Detalle", "Vence", "Estado"] },
  };
}

/** Opción de las Respuestas con IA: avisar también de cada conversación nueva. */
const campoAvisarNuevas: CampoConfig = {
  id: "avisarNuevas",
  tipo: "opcion",
  etiqueta: "Avisarte de cada conversación nueva",
  ayuda:
    "Además de cuando hace falta una persona, te llega un mail cada vez que alguien empieza a escribirte (uno por conversación, no por mensaje).",
  requerido: false,
  opciones: [
    { valor: "", etiqueta: "No, solo cuando haga falta una persona" },
    { valor: "si", etiqueta: "Sí, avisame de cada conversación nueva" },
  ],
};

export const automatizaciones: AutomatizacionCatalogo[] = [
  {
    slug: "seguimiento-clientes",
    area: "ventas",
    icono: "usuario-nuevo",
    titulo: "Seguimiento de clientes nuevos",
    beneficio: "Ningún contacto de tu web se queda sin respuesta.",
    cuando: "Alguien completa el formulario de tu web",
    entonces: [
      "Se guarda en tu planilla de clientes",
      "Le llega un mail de bienvenida",
      "Se avisa al vendedor (si querés, con la consulta analizada por IA y una respuesta sugerida)",
      "Si querés, queda anotada la tarea de responderle",
    ],
    herramientas: ["formulario", "sheets", "gmail", "ia"],
    rubros: ["comercio", "servicios", "industria"],
    usaHerramientas: ["gmail", "sheets"],
    requiereGoogle: true,
    plantillaN8n: "seguimiento-clientes.json",
    campos: [
      {
        id: "planillaClientes",
        tipo: "planilla",
        etiqueta: "Planilla de clientes",
        ayuda:
          "Pegá el link de la planilla de Google Sheets donde se van a guardar los contactos.",
        placeholder: "https://docs.google.com/spreadsheets/d/…",
        requerido: true,
        modelo: {
          archivo: "clientes.csv",
          columnas: ["Fecha", "Nombre", "Email", "Teléfono", "Mensaje"],
        },
      },
      {
        id: "emailVendedor",
        tipo: "email",
        etiqueta: "Mail del vendedor",
        ayuda: "A este mail le llega el aviso de cada cliente nuevo.",
        placeholder: "ventas@tuempresa.com",
        requerido: true,
      },
      {
        id: "asuntoBienvenida",
        tipo: "texto",
        etiqueta: "Asunto del mail de bienvenida",
        requerido: true,
        porDefecto: "¡Gracias por escribirnos!",
      },
      {
        id: "textoBienvenida",
        tipo: "textoLargo",
        etiqueta: "Texto del mail de bienvenida",
        requerido: true,
        variables: ["nombre", "empresa"],
        porDefecto:
          "Hola {nombre}:\n\nGracias por contactarte con {empresa}. Recibimos tu consulta y en breve te escribimos para ayudarte.\n\n¡Saludos!",
      },
      {
        id: "analizarIA",
        tipo: "opcion",
        etiqueta: "Analizar cada consulta con IA",
        ayuda:
          "La IA te dice qué tipo de consulta es (presupuesto, pedido, reclamo…), qué tan urgente es y te sugiere una respuesta para que la revises. Al cliente no le llega nada escrito por la IA. Si tu planilla tiene columnas «Categoría» y «Prioridad», también se completan.",
        requerido: false,
        opciones: [
          { valor: "", etiqueta: "No" },
          { valor: "si", etiqueta: "Sí, analizarlas con IA" },
        ],
      },
      campoPendientes("para responderle a cada contacto (vence mañana, o hoy si la IA dice que es urgente)"),
    ],
    prueba: {
      evento: {
        titulo: "Formulario completado en tu web",
        descripcion: "Una persona dejó sus datos en el formulario de contacto.",
        datos: [
          { etiqueta: "Nombre", valor: "Lucía Fernández" },
          { etiqueta: "Email", valor: "lucia.fernandez@ejemplo.com" },
          { etiqueta: "Teléfono", valor: "11 5555-0142" },
          {
            etiqueta: "Mensaje",
            valor: "Hola, quiero un presupuesto para 20 unidades.",
          },
        ],
      },
      pasos: [
        {
          titulo: "Recibir los datos del formulario",
          resultado: "Llegó el contacto de Lucía Fernández.",
        },
        {
          titulo: "Guardar en la planilla de clientes",
          resultado: "Se agregó una fila nueva en la planilla «Clientes».",
        },
        {
          titulo: "Mandar el mail de bienvenida",
          resultado:
            "Se envió «¡Gracias por escribirnos!» a lucia.fernandez@ejemplo.com.",
        },
        {
          titulo: "Avisar al vendedor",
          resultado: "Le llegó el aviso con los datos de Lucía al vendedor.",
        },
      ],
    },
    detalleDemo:
      "Cliente nuevo: Lucía Fernández. Guardado en la planilla, bienvenida enviada y vendedor avisado.",
  },
  {
    slug: "facturas-a-planilla",
    area: "administracion",
    icono: "factura",
    titulo: "Facturas recibidas a planilla",
    beneficio: "Tus gastos cargados y ordenados sin tipear nada.",
    cuando: "Llega un mail con una factura en PDF",
    entonces: [
      "La IA lee proveedor, monto, fecha y vencimiento",
      "Se cargan en tu planilla de gastos",
      "El PDF se guarda en tu Drive, en la carpeta «Facturas recibidas», por mes",
    ],
    herramientas: ["gmail", "ia", "sheets", "drive"],
    rubros: ["comercio", "gastronomia", "industria", "servicios"],
    usaHerramientas: ["gmail", "sheets"],
    requiereGoogle: true,
    plantillaN8n: "facturas-a-planilla.json",
    campos: [
      {
        id: "etiquetaGmail",
        tipo: "texto",
        etiqueta: "Etiqueta de Gmail a revisar",
        ayuda:
          "Si ya separás las facturas con una etiqueta en Gmail, escribí su nombre tal cual.",
        placeholder: "Facturas",
        requerido: false,
      },
      {
        id: "remitentes",
        tipo: "emails",
        etiqueta: "Remitentes a revisar",
        ayuda:
          "O escribí los mails de tus proveedores, separados por comas. Se leen solo los mails con PDF adjunto que lleguen desde que la actives.",
        placeholder: "facturacion@proveedor.com, admin@otroproveedor.com",
        requerido: false,
      },
      {
        id: "planillaGastos",
        tipo: "planilla",
        etiqueta: "Planilla de gastos",
        ayuda:
          "Pegá el link de la planilla donde se van a cargar las facturas. Si está vacía, le agregamos los títulos de las columnas. Los PDF se guardan en tu Drive, en la carpeta «Facturas recibidas».",
        placeholder: "https://docs.google.com/spreadsheets/d/…",
        requerido: true,
        modelo: {
          archivo: "gastos.csv",
          columnas: [
            "Fecha de carga",
            "Proveedor",
            "CUIT",
            "Comprobante",
            "Fecha",
            "Vencimiento",
            "Monto",
            "PDF",
          ],
        },
      },
    ],
    alMenosUno: {
      campos: ["etiquetaGmail", "remitentes"],
      mensaje: "Completá una etiqueta de Gmail o al menos un remitente.",
    },
    prueba: {
      evento: {
        titulo: "Llegó un mail con una factura",
        descripcion: "Un proveedor te mandó su factura en PDF.",
        datos: [
          { etiqueta: "De", valor: "facturacion@distribuidoralosandes.com.ar" },
          { etiqueta: "Asunto", valor: "Factura B 0003-00012345" },
          { etiqueta: "Adjunto", valor: "factura-0003-00012345.pdf (84 KB)" },
        ],
      },
      pasos: [
        {
          titulo: "Detectar el mail con la factura",
          resultado: "Mail de Distribuidora Los Andes con 1 PDF adjunto.",
        },
        {
          titulo: "Leer la factura con IA",
          resultado:
            "Proveedor: Distribuidora Los Andes SRL · Monto: $ 184.250,00 · Fecha: 14/10/2026 · Vence: 29/10/2026.",
        },
        {
          titulo: "Cargar en la planilla de gastos",
          resultado: "Se agregó la factura en la planilla «Gastos».",
        },
        {
          titulo: "Guardar el PDF en Drive",
          resultado: "Guardado en la carpeta Facturas recibidas / 2026-10.",
        },
      ],
    },
    detalleDemo:
      "Factura de Distribuidora Los Andes SRL por $ 184.250,00 cargada y guardada en Drive.",
  },
  {
    slug: "recordatorio-cobros",
    area: "finanzas",
    icono: "campana",
    titulo: "Recordatorio de cobros",
    beneficio: "Cobrá a tiempo sin tener que perseguir a nadie.",
    cuando: "Todos los días a las 9, se revisa tu planilla de facturas pendientes",
    entonces: [
      "Le llega un recordatorio al cliente antes del vencimiento",
      "Y otro si ya venció y sigue sin pagar",
      "Si sigue impaga, te avisa a vos",
    ],
    herramientas: ["sheets", "gmail"],
    rubros: ["servicios", "industria", "comercio"],
    usaHerramientas: ["gmail", "sheets", "mercadopago"],
    requiereGoogle: true,
    plantillaN8n: "recordatorio-cobros.json",
    campos: [
      {
        id: "planillaFacturas",
        tipo: "planilla",
        etiqueta: "Planilla de facturas pendientes",
        ayuda:
          "La planilla con las facturas que emitiste. Las que marques como «Pagada» dejan de recibir recordatorios. En la columna «Último recordatorio» anotamos qué mandamos y cuándo (si no la tiene, la agregamos).",
        placeholder: "https://docs.google.com/spreadsheets/d/…",
        requerido: true,
        modelo: {
          archivo: "facturas-pendientes.csv",
          columnas: [
            "Número",
            "Cliente",
            "Mail del cliente",
            "Monto",
            "Vencimiento",
            "Estado",
            "Último recordatorio",
          ],
        },
      },
      {
        id: "diasAntes",
        tipo: "numero",
        etiqueta: "Días antes del vencimiento",
        ayuda: "Cuántos días antes le recordamos al cliente que se le vence.",
        requerido: true,
        porDefecto: 3,
        min: 0,
        max: 30,
      },
      {
        id: "diasDespues",
        tipo: "numero",
        etiqueta: "Días después del vencimiento",
        ayuda:
          "Si pasados estos días sigue impaga, le mandamos otro recordatorio al cliente y te avisamos a vos.",
        requerido: true,
        porDefecto: 5,
        min: 1,
        max: 60,
      },
      {
        id: "textoRecordatorio",
        tipo: "textoLargo",
        etiqueta: "Texto del recordatorio (antes del vencimiento)",
        requerido: true,
        variables: ["cliente", "numero", "monto", "vencimiento"],
        porDefecto:
          "Hola {cliente}:\n\nTe recordamos que la factura {numero} por {monto} vence el {vencimiento}. Si ya la pagaste, ignorá este mensaje.\n\n¡Gracias!",
      },
      {
        id: "textoVencida",
        tipo: "textoLargo",
        etiqueta: "Texto del recordatorio (factura vencida)",
        requerido: true,
        variables: ["cliente", "numero", "monto", "vencimiento"],
        porDefecto:
          "Hola {cliente}:\n\nTe escribimos porque la factura {numero} por {monto} venció el {vencimiento} y todavía figura sin pagar. Si ya la pagaste, avisanos así la marcamos.\n\n¡Gracias!",
      },
      {
        id: "emailDuenio",
        tipo: "email",
        etiqueta: "Tu mail",
        ayuda: "Acá te avisamos de las facturas que siguen impagas.",
        placeholder: "vos@tuempresa.com",
        requerido: true,
      },
    ],
    prueba: {
      evento: {
        titulo: "Revisión diaria de las 9:00",
        descripcion: "Tu planilla tiene estas facturas sin cobrar.",
        datos: [
          { etiqueta: "Panadería San Martín", valor: "$ 45.000 · vence en 3 días" },
          { etiqueta: "Estudio Ríos", valor: "$ 120.000 · venció hace 2 días" },
          {
            etiqueta: "Ferretería El Tornillo",
            valor: "$ 32.500 · venció hace 5 días",
          },
        ],
      },
      pasos: [
        {
          titulo: "Leer la planilla de facturas pendientes",
          resultado: "Hay 3 facturas sin cobrar.",
        },
        {
          titulo: "Recordar las que están por vencer",
          resultado: "Recordatorio enviado a Panadería San Martín (vence en 3 días).",
        },
        {
          titulo: "Recordar las vencidas",
          resultado:
            "Recordatorio enviado a Ferretería El Tornillo (venció hace 5 días). Estudio Ríos todavía está dentro del plazo.",
        },
        {
          titulo: "Avisarte de las impagas",
          resultado:
            "Te llegó un aviso: Ferretería El Tornillo sigue impaga ($ 32.500).",
        },
      ],
    },
    detalleDemo:
      "3 facturas revisadas. 2 recordatorios enviados y 1 aviso de factura impaga.",
  },
  {
    slug: "resumen-diario",
    area: "gestion",
    icono: "grafico",
    titulo: "Resumen diario del negocio",
    beneficio: "Sabé cómo te fue hoy sin abrir ninguna planilla.",
    cuando: "Todos los días, a la hora que elijas",
    entonces: [
      "Se juntan ventas, cobros y pendientes de tus planillas",
      "La IA arma un resumen simple",
      "Te llega por mail",
    ],
    herramientas: ["sheets", "ia", "gmail"],
    rubros: ["comercio", "gastronomia", "servicios", "industria", "otro"],
    usaHerramientas: ["sheets", "gmail"],
    requiereGoogle: true,
    plantillaN8n: "resumen-diario.json",
    campos: [
      {
        id: "planillaVentas",
        tipo: "planilla",
        etiqueta: "Planilla de ventas",
        ayuda:
          "Si tenés ventas, cobros y pendientes en una sola planilla con pestañas, pegá el mismo link en los tres campos.",
        placeholder: "https://docs.google.com/spreadsheets/d/…",
        requerido: true,
        modelo: {
          archivo: "ventas.csv",
          columnas: ["Fecha", "Cliente", "Detalle", "Monto", "Medio de pago", "N° de operación"],
        },
      },
      {
        id: "planillaCobros",
        tipo: "planilla",
        etiqueta: "Planilla de cobros",
        placeholder: "https://docs.google.com/spreadsheets/d/…",
        requerido: false,
        modelo: {
          archivo: "cobros.csv",
          columnas: ["Fecha", "Cliente", "Monto", "Medio de pago"],
        },
      },
      {
        id: "planillaPendientes",
        tipo: "planilla",
        etiqueta: "Planilla de pendientes",
        placeholder: "https://docs.google.com/spreadsheets/d/…",
        requerido: false,
        modelo: {
          archivo: "pendientes.csv",
          columnas: ["Fecha", "Detalle", "Vence", "Estado"],
        },
      },
      {
        id: "hora",
        tipo: "hora",
        etiqueta: "Hora del resumen",
        ayuda: "Hora de Argentina.",
        requerido: true,
        porDefecto: "20:00",
      },
      {
        id: "destinatarios",
        tipo: "emails",
        etiqueta: "Destinatarios",
        ayuda: "Los mails que reciben el resumen, separados por comas.",
        placeholder: "vos@tuempresa.com, socio@tuempresa.com",
        requerido: true,
      },
    ],
    prueba: {
      evento: {
        titulo: "Son las 20:00, la hora que elegiste",
        descripcion: "Se leen las planillas del día.",
        datos: [
          { etiqueta: "Ventas", valor: "14 filas de hoy" },
          { etiqueta: "Cobros", valor: "6 filas de hoy" },
          { etiqueta: "Pendientes", valor: "9 sin terminar" },
        ],
      },
      pasos: [
        {
          titulo: "Juntar los datos de hoy",
          resultado: "14 ventas por $ 512.300 · 6 cobros por $ 210.000 · 9 pendientes.",
        },
        {
          titulo: "Armar el resumen con IA",
          resultado:
            "«Hoy vendiste $ 512.300, un 12 % más que ayer. Cobraste $ 210.000. Ojo: hay 2 pendientes que vencen mañana.»",
        },
        {
          titulo: "Mandarlo por mail",
          resultado: "Resumen enviado a 2 destinatarios.",
        },
      ],
    },
    detalleDemo: "Resumen del día enviado a 2 destinatarios.",
  },
  {
    slug: "pago-mercadopago-venta",
    area: "finanzas",
    icono: "billetera",
    titulo: "Pago de Mercado Pago → venta registrada",
    beneficio: "Cada cobro queda anotado como venta, sin cargarlo a mano.",
    cuando: "Entra un pago en tu cuenta de Mercado Pago",
    entonces: [
      "Se registra la venta en tu planilla",
      "Le llega el comprobante al cliente (si Mercado Pago nos pasa su mail)",
      "Si querés, queda anotada la tarea de preparar o entregar lo que pagó",
    ],
    herramientas: ["mercadopago", "sheets", "gmail"],
    rubros: ["comercio", "gastronomia", "servicios"],
    usaHerramientas: ["mercadopago"],
    requiereGoogle: true,
    requiereMercadoPago: true,
    plantillaN8n: "pago-mercadopago-venta.json",
    campos: [
      {
        id: "planillaVentas",
        tipo: "planilla",
        etiqueta: "Planilla de ventas",
        ayuda:
          "Donde se anota cada venta. Si usás el Resumen diario, poné la misma planilla: así el resumen también cuenta lo que cobrás por Mercado Pago.",
        placeholder: "https://docs.google.com/spreadsheets/d/…",
        requerido: true,
        modelo: {
          archivo: "ventas.csv",
          columnas: ["Fecha", "Cliente", "Detalle", "Monto", "Medio de pago", "N° de operación"],
        },
      },
      {
        id: "textoComprobante",
        tipo: "textoLargo",
        etiqueta: "Comprobante para el cliente",
        ayuda:
          "Se lo mandamos por mail cuando paga, si Mercado Pago nos pasa su mail. Si lo dejás vacío, no se manda.",
        requerido: false,
        variables: ["cliente", "monto", "fecha", "operacion", "empresa"],
        porDefecto:
          "Hola {cliente}:\n\nRecibimos tu pago de {monto} del {fecha} (operación de Mercado Pago {operacion}). ¡Gracias por tu compra!\n\n{empresa}",
      },
      campoPendientes("para preparar o entregar cada venta"),
    ],
    prueba: {
      evento: {
        titulo: "Entró un pago por Mercado Pago",
        descripcion: "Un cliente te pagó un pedido con Mercado Pago.",
        datos: [
          { etiqueta: "Monto", valor: "$ 24.300" },
          { etiqueta: "Medio", valor: "Dinero en cuenta" },
          { etiqueta: "Cliente", valor: "Martín Gómez" },
        ],
      },
      pasos: [
        {
          titulo: "Detectar el pago nuevo",
          resultado: "Pago aprobado de $ 24.300, operación 1234567890.",
        },
        {
          titulo: "Registrar la venta en tu planilla",
          resultado: "Se agregó la venta en la planilla «Ventas».",
        },
        {
          titulo: "Mandarle el comprobante al cliente",
          resultado: "Comprobante enviado a martin.gomez@ejemplo.com.",
        },
      ],
    },
    detalleDemo: "Venta de Martín Gómez por $ 24.300 registrada (Mercado Pago, operación 1234567890). Comprobante enviado.",
  },
  {
    slug: "alerta-stock-bajo",
    area: "stock",
    icono: "stock",
    titulo: "Alerta de stock bajo",
    beneficio: "Reponé antes de quedarte sin mercadería.",
    cuando: "Todos los días, a la hora que elijas, se revisa tu planilla de stock",
    entonces: [
      "Si algún producto llegó a su mínimo, te llega un aviso",
      "Con la lista de lo que hay que reponer, por proveedor",
    ],
    herramientas: ["sheets", "gmail"],
    rubros: ["comercio", "gastronomia", "industria"],
    usaHerramientas: ["sheets"],
    requiereGoogle: true,
    plantillaN8n: "alerta-stock-bajo.json",
    campos: [
      {
        id: "planillaStock",
        tipo: "planilla",
        etiqueta: "Planilla de stock",
        ayuda: "Una fila por producto, con el stock que tenés y el mínimo que no querés perforar.",
        placeholder: "https://docs.google.com/spreadsheets/d/…",
        requerido: true,
        modelo: {
          archivo: "stock.csv",
          columnas: ["Producto", "Stock", "Mínimo", "Proveedor"],
        },
      },
      {
        id: "hora",
        tipo: "hora",
        etiqueta: "Hora del aviso",
        ayuda: "Hora de Argentina. Si no hay nada para reponer, no te llega nada.",
        requerido: true,
        porDefecto: "08:00",
      },
      {
        id: "destinatarios",
        tipo: "emails",
        etiqueta: "Destinatarios",
        ayuda: "Los mails que reciben el aviso, separados por comas.",
        placeholder: "vos@tuempresa.com, compras@tuempresa.com",
        requerido: true,
      },
    ],
    prueba: {
      evento: {
        titulo: "Son las 8:00, la hora que elegiste",
        descripcion: "Se revisa tu planilla de stock.",
        datos: [
          { etiqueta: "Productos", valor: "12" },
          { etiqueta: "En el mínimo o por debajo", valor: "3" },
        ],
      },
      pasos: [
        {
          titulo: "Revisar el stock",
          resultado: "3 productos llegaron a su mínimo: tornillos, mechas y cinta aisladora.",
        },
        {
          titulo: "Mandarte la lista para reponer",
          resultado: "Aviso enviado a 1 destinatario, agrupado por proveedor.",
        },
      ],
    },
    detalleDemo: "12 productos revisados: 3 para reponer. Aviso enviado a 1 destinatario.",
  },
  {
    slug: "respuestas-ia-mensajes",
    area: "atencion",
    icono: "mensaje",
    titulo: "Respuestas automáticas con IA por WhatsApp",
    beneficio: "Contestá las consultas de siempre al instante, a toda hora.",
    cuando: "Te llega un mensaje por WhatsApp",
    entonces: [
      "La IA responde con la información de tu negocio",
      "Si no sabe qué contestar, te pasa la conversación por mail",
      "Si querés, te avisa de cada conversación nueva y anota la tarea de seguir las que necesitan una persona",
    ],
    herramientas: ["whatsapp", "ia", "gmail"],
    rubros: ["comercio", "gastronomia", "servicios"],
    usaHerramientas: ["whatsapp"],
    requiereGoogle: true,
    requiereWhatsApp: true,
    plantillaN8n: "respuestas-ia-mensajes.json",
    campos: [
      {
        id: "infoNegocio",
        tipo: "textoLargo",
        etiqueta: "Lo que tiene que saber de tu negocio",
        ayuda:
          "La IA contesta solo con esto: horarios, dirección, qué vendés y a qué precio, medios de pago, envíos y las preguntas que te hacen siempre. Lo que no esté acá no lo inventa: te pasa la conversación.",
        placeholder:
          "Abrimos de lunes a sábado de 9 a 20 h. Estamos en Av. Siempre Viva 742. Hacemos envíos en el día dentro de la ciudad ($ 3.000). Aceptamos efectivo, transferencia y Mercado Pago…",
        requerido: true,
      },
      {
        id: "emailAviso",
        tipo: "email",
        etiqueta: "Mail para avisarte",
        ayuda:
          "Cuando la IA no sabe qué contestar, o el cliente quiere hablar con una persona, te llega la conversación acá para que sigas vos.",
        placeholder: "vos@tuempresa.com",
        requerido: true,
      },
      campoAvisarNuevas,
      campoPendientes("cada vez que haga falta una persona (un pedido, una reserva, un reclamo)"),
    ],
    prueba: {
      evento: {
        titulo: "Llegó un mensaje por WhatsApp",
        descripcion: "Una clienta pregunta algo que está en la información de tu negocio.",
        datos: [
          { etiqueta: "De", valor: "Laura" },
          { etiqueta: "Mensaje", valor: "¡Hola! ¿Hasta qué hora abren hoy?" },
        ],
      },
      pasos: [
        {
          titulo: "Leer el mensaje con IA",
          resultado: "La respuesta está en la información de tu negocio.",
        },
        {
          titulo: "Responder por WhatsApp",
          resultado: "«¡Hola, Laura! Hoy abrimos hasta las 20 h. ¡Te esperamos!»",
        },
        {
          titulo: "Avisarte si hace falta una persona",
          resultado: "No hizo falta: la IA pudo responder sola.",
        },
      ],
    },
    detalleDemo: "Respondimos a Laura por WhatsApp: «¡Hola, Laura! Hoy abrimos hasta las 20 h. ¡Te esperamos!»",
  },
  {
    slug: "respuestas-ia-instagram",
    area: "atencion",
    icono: "mensaje",
    titulo: "Respuestas automáticas con IA por Instagram",
    beneficio: "Contestá los mensajes directos al instante, a toda hora.",
    cuando: "Te llega un mensaje directo en Instagram",
    entonces: [
      "La IA responde con la información de tu negocio",
      "Si no sabe qué contestar, te pasa la conversación por mail",
      "Si querés, te avisa de cada conversación nueva y anota la tarea de seguir las que necesitan una persona",
    ],
    herramientas: ["instagram", "ia", "gmail"],
    rubros: ["comercio", "gastronomia", "servicios"],
    usaHerramientas: [],
    requiereGoogle: true,
    requiereInstagram: true,
    plantillaN8n: "respuestas-ia-instagram.json",
    campos: [
      {
        id: "infoNegocio",
        tipo: "textoLargo",
        etiqueta: "Lo que tiene que saber de tu negocio",
        ayuda:
          "La IA contesta solo con esto: horarios, dirección, qué vendés y a qué precio, medios de pago, envíos y las preguntas que te hacen siempre. Lo que no esté acá no lo inventa: te pasa la conversación. Si también usás las respuestas por WhatsApp, podés poner el mismo texto.",
        placeholder:
          "Abrimos de lunes a sábado de 9 a 20 h. Estamos en Av. Siempre Viva 742. Hacemos envíos en el día dentro de la ciudad ($ 3.000). Aceptamos efectivo, transferencia y Mercado Pago…",
        requerido: true,
      },
      {
        id: "emailAviso",
        tipo: "email",
        etiqueta: "Mail para avisarte",
        ayuda:
          "Cuando la IA no sabe qué contestar, o el cliente quiere hablar con una persona, te llega la conversación acá para que sigas vos desde Instagram.",
        placeholder: "vos@tuempresa.com",
        requerido: true,
      },
      campoAvisarNuevas,
      campoPendientes("cada vez que haga falta una persona (un pedido, una reserva, un reclamo)"),
    ],
    prueba: {
      evento: {
        titulo: "Llegó un mensaje directo en Instagram",
        descripcion: "Alguien que vio una publicación pregunta por un producto.",
        datos: [
          { etiqueta: "De", valor: "@martu.decoracion" },
          { etiqueta: "Mensaje", valor: "Hola! ¿Hacen envíos al interior?" },
        ],
      },
      pasos: [
        {
          titulo: "Leer el mensaje con IA",
          resultado: "La respuesta está en la información de tu negocio.",
        },
        {
          titulo: "Responder por Instagram",
          resultado: "«¡Hola! Sí, enviamos a todo el país por correo. ¿A qué ciudad sería?»",
        },
        {
          titulo: "Avisarte si hace falta una persona",
          resultado: "No hizo falta: la IA pudo responder sola.",
        },
      ],
    },
    detalleDemo: "Respondimos por Instagram a un cliente que preguntó «¿Hacen envíos al interior?».",
  },
  {
    slug: "saludo-cumpleanos",
    area: "marketing",
    icono: "regalo",
    titulo: "Saludo de cumpleaños",
    beneficio: "Tus clientes se sienten recordados, sin que tengas que acordarte vos.",
    cuando: "Todos los días, a la hora que elijas, se revisa tu planilla de clientes",
    entonces: ["A cada cliente que cumple años le llega un saludo por mail", "Con el beneficio que quieras regalarle"],
    herramientas: ["sheets", "gmail"],
    rubros: ["comercio", "gastronomia", "servicios"],
    usaHerramientas: ["sheets", "gmail"],
    requiereGoogle: true,
    plantillaN8n: "saludo-cumpleanos.json",
    campos: [
      {
        id: "planillaClientes",
        tipo: "planilla",
        etiqueta: "Planilla de clientes",
        ayuda: "Con el nombre, el mail y el cumpleaños de cada cliente (con o sin el año: «15/03» alcanza).",
        placeholder: "https://docs.google.com/spreadsheets/d/…",
        requerido: true,
        modelo: { archivo: "cumpleanos.csv", columnas: ["Nombre", "Mail", "Cumpleaños"] },
      },
      { id: "hora", tipo: "hora", etiqueta: "Hora del saludo", ayuda: "Hora de Argentina.", requerido: true, porDefecto: "09:00" },
      {
        id: "asunto",
        tipo: "texto",
        etiqueta: "Asunto del mail",
        requerido: true,
        variables: ["nombre", "empresa"],
        porDefecto: "¡Feliz cumpleaños, {nombre}! 🎂",
      },
      {
        id: "texto",
        tipo: "textoLargo",
        etiqueta: "Saludo",
        ayuda: "Si querés regalarle algo (un descuento, un envío gratis), contalo acá.",
        requerido: true,
        variables: ["nombre", "empresa"],
        porDefecto:
          "¡Hola, {nombre}!\n\nHoy es tu cumpleaños y en {empresa} no nos lo queríamos perder. Te deseamos un día hermoso.\n\nComo regalo, esta semana tenés un 10% de descuento en tu compra: mostrá este mail o mencionalo al pagar.\n\n¡Un abrazo!\n{empresa}",
      },
    ],
    prueba: {
      evento: {
        titulo: "Hoy cumple años una clienta",
        descripcion: "Está en tu planilla de clientes, con su mail.",
        datos: [
          { etiqueta: "Clienta", valor: "Lucía Fernández" },
          { etiqueta: "Cumpleaños", valor: "Hoy" },
        ],
      },
      pasos: [
        { titulo: "Revisar la planilla", resultado: "1 cliente cumple años hoy." },
        { titulo: "Mandarle el saludo", resultado: "Saludo enviado a lucia.fernandez@ejemplo.com." },
      ],
    },
    detalleDemo: "Saludamos por su cumpleaños a Lucía Fernández.",
  },
  {
    slug: "pedido-resena",
    area: "marketing",
    icono: "estrella",
    titulo: "Pedido de reseña",
    beneficio: "Más reseñas en Google, sin tener que pedirlas una por una.",
    cuando: "Unos días después de cada venta (según tu planilla de ventas)",
    entonces: ["Le llega un mail al cliente pidiéndole su opinión", "Con el link para dejarte una reseña"],
    herramientas: ["sheets", "gmail"],
    rubros: ["comercio", "gastronomia", "servicios"],
    usaHerramientas: ["sheets", "gmail"],
    requiereGoogle: true,
    plantillaN8n: "pedido-resena.json",
    campos: [
      {
        id: "planillaVentas",
        tipo: "planilla",
        etiqueta: "Planilla de ventas",
        ayuda: "Necesita una columna «Mail» con el mail del cliente. Si usás Pago de Mercado Pago, se completa sola. A cada cliente se le pide una sola vez.",
        placeholder: "https://docs.google.com/spreadsheets/d/…",
        requerido: true,
        modelo: { archivo: "ventas.csv", columnas: ["Fecha", "Cliente", "Detalle", "Monto", "Mail"] },
      },
      {
        id: "diasDespues",
        tipo: "numero",
        etiqueta: "Días después de la compra",
        ayuda: "Cuántos días esperamos para preguntarle cómo le fue.",
        requerido: true,
        porDefecto: 3,
        min: 1,
        max: 30,
      },
      {
        id: "linkResena",
        tipo: "texto",
        etiqueta: "Link para dejar la reseña",
        ayuda: "En Google Maps, buscá tu negocio → «Pedir reseñas» → copiá el link. Si lo dejás vacío, el cliente te responde el mail.",
        placeholder: "https://g.page/r/…",
        requerido: false,
      },
      { id: "hora", tipo: "hora", etiqueta: "Hora del mail", ayuda: "Hora de Argentina.", requerido: true, porDefecto: "11:00" },
      {
        id: "asunto",
        tipo: "texto",
        etiqueta: "Asunto del mail",
        requerido: true,
        variables: ["cliente", "empresa"],
        porDefecto: "¿Cómo te fue con tu compra, {cliente}?",
      },
      {
        id: "texto",
        tipo: "textoLargo",
        etiqueta: "Mensaje",
        requerido: true,
        variables: ["cliente", "link", "empresa"],
        porDefecto:
          "Hola {cliente}:\n\n¡Gracias por tu compra en {empresa}! Nos ayudaría mucho saber cómo te fue. ¿Nos dejás tu opinión? Es un minuto:\n\n{link}\n\n¡Gracias!\n{empresa}",
      },
    ],
    prueba: {
      evento: {
        titulo: "Pasaron 3 días de una venta",
        descripcion: "La venta está en tu planilla, con el mail del cliente.",
        datos: [
          { etiqueta: "Cliente", valor: "Martín Gómez" },
          { etiqueta: "Compra", valor: "Taladro percutor" },
        ],
      },
      pasos: [
        { titulo: "Buscar las ventas de hace 3 días", resultado: "2 ventas con mail del cliente." },
        { titulo: "Pedirles su opinión", resultado: "Mails enviados con el link para dejar la reseña." },
      ],
    },
    detalleDemo: "Le pedimos su opinión a Martín Gómez y Lucía Fernández.",
  },
  {
    slug: "recordatorio-turnos",
    area: "atencion",
    icono: "calendario",
    titulo: "Recordatorio de turnos",
    beneficio: "Menos clientes que se olvidan del turno.",
    cuando: "Todos los días, a la hora que elijas, se revisan los turnos de mañana",
    entonces: ["Cada cliente recibe un recordatorio con el día, la hora y el servicio", "Los turnos cancelados no se recuerdan"],
    herramientas: ["sheets", "gmail"],
    rubros: ["servicios"],
    usaHerramientas: ["sheets", "gmail"],
    requiereGoogle: true,
    plantillaN8n: "recordatorio-turnos.json",
    campos: [
      {
        id: "planillaTurnos",
        tipo: "planilla",
        etiqueta: "Planilla de turnos",
        ayuda: "Una fila por turno. Si en «Estado» ponés «Cancelado», no se recuerda.",
        placeholder: "https://docs.google.com/spreadsheets/d/…",
        requerido: true,
        modelo: {
          archivo: "turnos.csv",
          columnas: ["Fecha", "Hora", "Cliente", "Mail", "Teléfono", "Servicio", "Estado", "Comentario"],
        },
      },
      {
        id: "hora",
        tipo: "hora",
        etiqueta: "Hora del recordatorio",
        ayuda: "Hora de Argentina. Se manda el día anterior al turno.",
        requerido: true,
        porDefecto: "18:00",
      },
      {
        id: "asunto",
        tipo: "texto",
        etiqueta: "Asunto del mail",
        requerido: true,
        variables: ["cliente", "fecha", "hora", "servicio", "empresa"],
        porDefecto: "Te recordamos tu turno de mañana a las {hora}",
      },
      {
        id: "texto",
        tipo: "textoLargo",
        etiqueta: "Recordatorio",
        requerido: true,
        variables: ["cliente", "fecha", "hora", "servicio", "empresa"],
        porDefecto:
          "Hola {cliente}:\n\nTe recordamos tu turno de mañana, {fecha}, a las {hora} ({servicio}).\n\nSi no podés venir, avisanos respondiendo este mail así le damos el lugar a otra persona.\n\n¡Te esperamos!\n{empresa}",
      },
    ],
    prueba: {
      evento: {
        titulo: "Mañana hay turnos",
        descripcion: "Se revisa tu planilla de turnos.",
        datos: [
          { etiqueta: "Turnos de mañana", valor: "4" },
          { etiqueta: "Cancelados", valor: "1" },
        ],
      },
      pasos: [
        { titulo: "Revisar los turnos de mañana", resultado: "3 turnos para recordar." },
        { titulo: "Mandar los recordatorios", resultado: "Recordatorios enviados a 3 clientes." },
      ],
    },
    detalleDemo: "Recordamos 3 turnos de mañana: Ana López (10:00), Juan Pérez (11:30), Lucía Fernández (16:00).",
  },
  {
    slug: "clientes-inactivos",
    area: "ventas",
    icono: "usuario-ausente",
    titulo: "Clientes que dejaron de comprar",
    beneficio: "Recuperá clientes antes de perderlos.",
    cuando: "Cada lunes se revisa tu planilla de ventas",
    entonces: [
      "Te llega la lista de los clientes que pasaron los días que elijas sin comprar",
      "Si querés, les escribe a cada uno un mensaje tuyo",
    ],
    herramientas: ["sheets", "gmail"],
    rubros: ["comercio", "gastronomia", "servicios", "industria"],
    usaHerramientas: ["sheets", "gmail"],
    requiereGoogle: true,
    plantillaN8n: "clientes-inactivos.json",
    campos: [
      {
        id: "planillaVentas",
        tipo: "planilla",
        etiqueta: "Planilla de ventas",
        ayuda: "Se agrupa por cliente (por su mail, si está en la planilla). Las ventas a «Consumidor final» no cuentan.",
        placeholder: "https://docs.google.com/spreadsheets/d/…",
        requerido: true,
        modelo: { archivo: "ventas.csv", columnas: ["Fecha", "Cliente", "Detalle", "Monto", "Mail"] },
      },
      {
        id: "dias",
        tipo: "numero",
        etiqueta: "Días sin comprar",
        ayuda: "A partir de cuántos días sin comprar te avisamos.",
        requerido: true,
        porDefecto: 60,
        min: 15,
        max: 365,
      },
      { id: "hora", tipo: "hora", etiqueta: "Hora del aviso (los lunes)", ayuda: "Hora de Argentina.", requerido: true, porDefecto: "09:00" },
      {
        id: "destinatarios",
        tipo: "emails",
        etiqueta: "Destinatarios",
        ayuda: "Los mails que reciben la lista, separados por comas.",
        placeholder: "vos@tuempresa.com",
        requerido: true,
      },
      {
        id: "asunto",
        tipo: "texto",
        etiqueta: "Asunto del mail para los clientes",
        requerido: false,
        variables: ["cliente", "empresa"],
        porDefecto: "¡Te extrañamos, {cliente}!",
      },
      {
        id: "texto",
        tipo: "textoLargo",
        etiqueta: "Mensaje para los clientes (opcional)",
        ayuda: "Si lo dejás vacío, solo te llega la lista a vos y no les escribimos.",
        requerido: false,
        variables: ["cliente", "empresa"],
        porDefecto:
          "Hola {cliente}:\n\nHace un tiempo que no te vemos por {empresa} y queríamos saber cómo estás. Si necesitás algo, respondé este mail y te ayudamos.\n\n¡Saludos!\n{empresa}",
      },
    ],
    prueba: {
      evento: {
        titulo: "Es lunes",
        descripcion: "Se revisa tu planilla de ventas.",
        datos: [
          { etiqueta: "Clientes", valor: "48" },
          { etiqueta: "Sin comprar hace más de 60 días", valor: "2 nuevos esta semana" },
        ],
      },
      pasos: [
        { titulo: "Buscar a los que dejaron de comprar", resultado: "Kiosco Don Pepe y Estudio Ríos pasaron los 60 días." },
        { titulo: "Mandarte la lista", resultado: "Lista enviada a vos@tuempresa.com." },
        { titulo: "Escribirles", resultado: "Mensaje enviado a los 2 clientes." },
      ],
    },
    detalleDemo: "Dejaron de comprar (más de 60 días): Kiosco Don Pepe, Estudio Ríos. Te mandamos la lista. Les escribimos a los 2.",
  },
  {
    slug: "vencimientos-proveedores",
    area: "administracion",
    icono: "vencimiento",
    titulo: "Vencimientos a proveedores",
    beneficio: "Pagá a tiempo y sin recargos.",
    cuando: "Todos los días, a la hora que elijas, se revisa tu planilla de gastos",
    entonces: [
      "Si una factura vence hoy o en los próximos días, te llega un aviso",
      "También las vencidas que todavía no marcaste como pagadas",
    ],
    herramientas: ["sheets", "gmail"],
    rubros: ["comercio", "gastronomia", "servicios", "industria"],
    usaHerramientas: ["sheets", "gmail"],
    requiereGoogle: true,
    plantillaN8n: "vencimientos-proveedores.json",
    campos: [
      {
        id: "planillaGastos",
        tipo: "planilla",
        etiqueta: "Planilla de gastos",
        ayuda: "La que llena «Facturas recibidas a planilla» sirve tal cual. Sumale una columna «Estado» y marcá «Pagada» las que ya pagaste.",
        placeholder: "https://docs.google.com/spreadsheets/d/…",
        requerido: true,
        modelo: { archivo: "gastos.csv", columnas: ["Proveedor", "Comprobante", "Vencimiento", "Monto", "Estado"] },
      },
      {
        id: "diasAntes",
        tipo: "numero",
        etiqueta: "Días antes del vencimiento",
        ayuda: "Con cuántos días de anticipación te avisamos.",
        requerido: true,
        porDefecto: 3,
        min: 1,
        max: 30,
      },
      { id: "hora", tipo: "hora", etiqueta: "Hora del aviso", ayuda: "Hora de Argentina. Si no hay nada por vencer, no te llega nada.", requerido: true, porDefecto: "09:00" },
      {
        id: "destinatarios",
        tipo: "emails",
        etiqueta: "Destinatarios",
        ayuda: "Los mails que reciben el aviso, separados por comas.",
        placeholder: "vos@tuempresa.com, administracion@tuempresa.com",
        requerido: true,
      },
    ],
    prueba: {
      evento: {
        titulo: "Son las 9:00, la hora que elegiste",
        descripcion: "Se revisa tu planilla de gastos.",
        datos: [
          { etiqueta: "Facturas", valor: "34" },
          { etiqueta: "Vencen en los próximos 3 días", valor: "2" },
        ],
      },
      pasos: [
        { titulo: "Revisar los vencimientos", resultado: "1 vence hoy y 2 en los próximos 3 días." },
        { titulo: "Mandarte el aviso", resultado: "Aviso enviado con el proveedor, el monto y el link a cada PDF." },
      ],
    },
    detalleDemo: "Revisamos 34 facturas: 1 vence hoy y 2 en los próximos 3 días. Aviso enviado.",
  },
  {
    slug: "reporte-semanal-ventas",
    area: "gestion",
    icono: "reporte",
    titulo: "Reporte semanal de ventas con IA",
    beneficio: "Cada lunes, cómo te fue la semana en un mail.",
    cuando: "Cada lunes, a la hora que elijas",
    entonces: [
      "Se comparan las ventas de la semana pasada con la anterior",
      "Lo más vendido, tus mejores clientes y un comentario de la IA, por mail",
    ],
    herramientas: ["sheets", "ia", "gmail"],
    rubros: ["comercio", "gastronomia", "servicios", "industria"],
    usaHerramientas: ["sheets"],
    requiereGoogle: true,
    plantillaN8n: "reporte-semanal-ventas.json",
    campos: [
      {
        id: "planillaVentas",
        tipo: "planilla",
        etiqueta: "Planilla de ventas",
        ayuda: "La misma del Resumen diario o de Pago de Mercado Pago sirve.",
        placeholder: "https://docs.google.com/spreadsheets/d/…",
        requerido: true,
        modelo: { archivo: "ventas.csv", columnas: ["Fecha", "Cliente", "Detalle", "Monto", "Medio de pago"] },
      },
      { id: "hora", tipo: "hora", etiqueta: "Hora del reporte (los lunes)", ayuda: "Hora de Argentina.", requerido: true, porDefecto: "09:00" },
      {
        id: "destinatarios",
        tipo: "emails",
        etiqueta: "Destinatarios",
        ayuda: "Los mails que reciben el reporte, separados por comas.",
        placeholder: "vos@tuempresa.com, socio@tuempresa.com",
        requerido: true,
      },
    ],
    prueba: {
      evento: {
        titulo: "Es lunes a las 9:00",
        descripcion: "Se leen las ventas de la semana pasada y de la anterior.",
        datos: [
          { etiqueta: "Semana pasada", valor: "$ 1.240.000 en 86 ventas" },
          { etiqueta: "Semana anterior", valor: "$ 1.050.000" },
        ],
      },
      pasos: [
        { titulo: "Calcular la semana", resultado: "+18% contra la semana anterior. El mejor día fue el viernes." },
        { titulo: "Escribir el comentario con IA", resultado: "«Buena semana: el viernes vendiste casi el doble que el resto…»" },
        { titulo: "Mandar el reporte", resultado: "Reporte enviado a 2 destinatarios." },
      ],
    },
    detalleDemo: "Reporte de la semana enviado: $ 1.240.000 en 86 ventas (+18%).",
  },
  {
    slug: "resumen-mensual-mercadopago",
    area: "finanzas",
    icono: "resumen",
    titulo: "Resumen mensual de Mercado Pago",
    beneficio: "Cuánto cobraste y cuánto se quedó Mercado Pago, sin hacer cuentas.",
    cuando: "El 1 de cada mes",
    entonces: [
      "Te llega lo que cobraste el mes pasado por Mercado Pago",
      "Las comisiones, el neto, el mejor día y los medios de pago",
    ],
    herramientas: ["mercadopago", "gmail"],
    rubros: ["comercio", "gastronomia", "servicios"],
    usaHerramientas: ["mercadopago"],
    requiereGoogle: true,
    requiereMercadoPago: true,
    plantillaN8n: "resumen-mensual-mercadopago.json",
    campos: [
      {
        id: "destinatarios",
        tipo: "emails",
        etiqueta: "Destinatarios",
        ayuda: "Los mails que reciben el resumen, separados por comas. Llega el 1 de cada mes a las 9.",
        placeholder: "vos@tuempresa.com, contador@estudio.com",
        requerido: true,
      },
    ],
    prueba: {
      evento: {
        titulo: "Es 1 de mes",
        descripcion: "Se buscan los pagos que cobraste el mes pasado.",
        datos: [
          { etiqueta: "Pagos", valor: "312" },
          { etiqueta: "Devoluciones", valor: "2" },
        ],
      },
      pasos: [
        { titulo: "Calcular el mes", resultado: "Cobraste $ 4.850.000; Mercado Pago se quedó con $ 291.000 (6%)." },
        { titulo: "Mandarte el resumen", resultado: "Resumen enviado a vos y a tu contador." },
      ],
    },
    detalleDemo: "Resumen del mes enviado: $ 4.850.000 en 312 pagos ($ 4.559.000 netos).",
  },
  {
    slug: "aviso-venta-grande",
    area: "finanzas",
    icono: "venta-grande",
    titulo: "Aviso de venta grande",
    beneficio: "Enterate al instante cuando entra una venta importante.",
    cuando: "Entra un pago de Mercado Pago de más del monto que elijas",
    entonces: ["Te llega un mail con el monto, el cliente y cómo pagó"],
    herramientas: ["mercadopago", "gmail"],
    rubros: ["comercio", "gastronomia", "servicios", "industria"],
    usaHerramientas: ["mercadopago"],
    requiereGoogle: true,
    requiereMercadoPago: true,
    plantillaN8n: "aviso-venta-grande.json",
    campos: [
      {
        id: "montoMinimo",
        tipo: "numero",
        etiqueta: "Monto a partir del cual te avisamos",
        ayuda: "En pesos, sin puntos. Revisamos tus pagos cada 5 minutos.",
        requerido: true,
        porDefecto: 100000,
        min: 1,
        max: 1000000000,
      },
      {
        id: "destinatarios",
        tipo: "emails",
        etiqueta: "Destinatarios",
        ayuda: "Los mails que reciben el aviso, separados por comas.",
        placeholder: "vos@tuempresa.com",
        requerido: true,
      },
    ],
    prueba: {
      evento: {
        titulo: "Entró un pago grande",
        descripcion: "Un cliente pagó con Mercado Pago.",
        datos: [
          { etiqueta: "Monto", valor: "$ 350.000" },
          { etiqueta: "Medio", valor: "Tarjeta de crédito en 3 cuotas" },
        ],
      },
      pasos: [
        { titulo: "Detectar el pago", resultado: "Supera los $ 100.000 que elegiste." },
        { titulo: "Avisarte", resultado: "Aviso enviado a vos@tuempresa.com." },
      ],
    },
    detalleDemo: "Te avisamos de una venta grande: $ 350.000 de Martín Gómez.",
  },
  {
    slug: "consultas-sin-compra",
    area: "ventas",
    icono: "seguimiento",
    titulo: "Consultas que no terminaron en compra",
    beneficio: "Volvé a contactar a quien te consultó y no compró, antes de que se enfríe.",
    cuando: "Todos los días, a la hora que elijas, se cruzan las consultas con tus ventas",
    entonces: [
      "Te llega la lista de quienes consultaron hace unos días y todavía no compraron",
      "Si querés, les llega un mensaje tuyo de seguimiento",
      "Si querés, queda anotada la tarea de contactarlos",
    ],
    herramientas: ["formulario", "sheets", "gmail"],
    rubros: ["comercio", "servicios", "industria"],
    usaHerramientas: ["sheets", "gmail"],
    requiereGoogle: true,
    plantillaN8n: "consultas-sin-compra.json",
    campos: [
      {
        id: "planillaContactos",
        tipo: "planilla",
        etiqueta: "Planilla de contactos",
        ayuda: "La que llena el Seguimiento de clientes nuevos con cada consulta del formulario.",
        placeholder: "https://docs.google.com/spreadsheets/d/…",
        requerido: true,
        modelo: { archivo: "clientes.csv", columnas: ["Fecha", "Nombre", "Email", "Teléfono", "Mensaje"] },
      },
      {
        id: "planillaVentas",
        tipo: "planilla",
        etiqueta: "Planilla de ventas",
        ayuda: "Sabemos quién compró por el mail: la planilla tiene que tener la columna «Mail».",
        placeholder: "https://docs.google.com/spreadsheets/d/…",
        requerido: true,
        modelo: { archivo: "ventas.csv", columnas: ["Fecha", "Cliente", "Detalle", "Monto", "Mail"] },
      },
      {
        id: "dias",
        tipo: "numero",
        etiqueta: "Días desde la consulta",
        ayuda: "Cuántos días después de la consulta, si todavía no compró, te avisamos.",
        requerido: true,
        porDefecto: 7,
        min: 1,
        max: 90,
      },
      { id: "hora", tipo: "hora", etiqueta: "Hora del aviso", ayuda: "Hora de Argentina.", requerido: true, porDefecto: "10:00" },
      {
        id: "emailVendedor",
        tipo: "email",
        etiqueta: "Mail del vendedor",
        ayuda: "A este mail le llega la lista.",
        placeholder: "ventas@tuempresa.com",
        requerido: true,
      },
      {
        id: "asunto",
        tipo: "texto",
        etiqueta: "Asunto del mail de seguimiento",
        requerido: false,
        variables: ["nombre", "empresa"],
        porDefecto: "¿Te quedó alguna duda, {nombre}?",
      },
      {
        id: "texto",
        tipo: "textoLargo",
        etiqueta: "Mensaje de seguimiento (opcional)",
        ayuda: "Se le manda una sola vez a cada persona. Si lo dejás vacío, solo te llega la lista a vos.",
        requerido: false,
        variables: ["nombre", "empresa"],
        porDefecto:
          "Hola {nombre}:\n\nHace unos días nos escribiste y queríamos saber si te quedó alguna duda. Si querés, respondé este mail y te ayudamos.\n\n¡Saludos!\n{empresa}",
      },
      campoPendientes("para contactar a cada persona"),
    ],
    prueba: {
      evento: {
        titulo: "Es la hora del aviso",
        descripcion: "Se cruzan las consultas del formulario con tus ventas.",
        datos: [
          { etiqueta: "Consultas", valor: "23" },
          { etiqueta: "Sin compra hace 7 días o más", valor: "2 nuevas" },
        ],
      },
      pasos: [
        { titulo: "Buscar a quienes no compraron", resultado: "Lucía Fernández y Juan Pérez consultaron hace 8 días." },
        { titulo: "Mandarte la lista", resultado: "Lista enviada a ventas@tuempresa.com." },
        { titulo: "Escribirles", resultado: "Mensaje de seguimiento enviado a los 2." },
      ],
    },
    detalleDemo: "Consultaron y todavía no compraron: Lucía Fernández, Juan Pérez. Te mandamos la lista. Les escribimos a los 2.",
  },
  {
    slug: "lista-clientes",
    area: "ventas",
    icono: "lista-clientes",
    titulo: "Lista de clientes al día",
    beneficio: "Todos tus clientes en una sola planilla, sin cargarlos a mano.",
    cuando: "Cada una hora",
    entonces: [
      "Se juntan los contactos del formulario, los que te compraron y los que te escribieron por WhatsApp o Instagram",
      "Se agregan los clientes nuevos y se actualizan sus datos, sin repetir a nadie",
      "Lo que escribas vos en la planilla no se toca",
    ],
    herramientas: ["sheets", "formulario", "whatsapp", "instagram"],
    rubros: ["comercio", "gastronomia", "servicios", "industria"],
    usaHerramientas: ["sheets"],
    requiereGoogle: true,
    plantillaN8n: "lista-clientes.json",
    campos: [
      {
        id: "planillaLista",
        tipo: "planilla",
        etiqueta: "Planilla de la lista de clientes",
        ayuda:
          "Una planilla vacía (o con las columnas del modelo). Podés sumarle columnas tuyas, como «Notas»: no las tocamos. Si corregís un nombre o un mail, se respeta. Si borrás una fila, la persona vuelve a aparecer.",
        placeholder: "https://docs.google.com/spreadsheets/d/…",
        requerido: true,
        modelo: {
          archivo: "lista-clientes.csv",
          columnas: ["Nombre", "Mail", "Teléfono", "Instagram", "Origen", "Primer contacto", "Último contacto", "Compras", "Total comprado", "Última compra"],
        },
      },
      {
        id: "planillaContactos",
        tipo: "planilla",
        etiqueta: "Planilla de contactos del formulario",
        ayuda: "La que llena el Seguimiento de clientes nuevos.",
        placeholder: "https://docs.google.com/spreadsheets/d/…",
        requerido: false,
        modelo: { archivo: "clientes.csv", columnas: ["Fecha", "Nombre", "Email", "Teléfono", "Mensaje"] },
      },
      {
        id: "planillaVentas",
        tipo: "planilla",
        etiqueta: "Planilla de ventas",
        ayuda: "Para contar las compras de cada cliente. Las ventas sin mail ni teléfono no se pueden asignar a nadie.",
        placeholder: "https://docs.google.com/spreadsheets/d/…",
        requerido: false,
        modelo: { archivo: "ventas.csv", columnas: ["Fecha", "Cliente", "Detalle", "Monto", "Mail"] },
      },
      {
        id: "incluirMensajes",
        tipo: "opcion",
        etiqueta: "Sumar a quienes te escriben por WhatsApp e Instagram",
        ayuda:
          "Hace falta tener activas las Respuestas con IA de ese canal (son las que reciben los mensajes). Para los de Instagram, la planilla necesita la columna «Instagram».",
        requerido: false,
        opciones: [
          { valor: "", etiqueta: "No" },
          { valor: "si", etiqueta: "Sí, sumarlos" },
        ],
      },
    ],
    alMenosUno: {
      campos: ["planillaContactos", "planillaVentas", "incluirMensajes"],
      mensaje: "Elegí de dónde salen los clientes: la planilla de contactos, la de ventas o los mensajes.",
    },
    prueba: {
      evento: {
        titulo: "Pasó una hora",
        descripcion: "Se revisan tus contactos, tus ventas y tus mensajes.",
        datos: [
          { etiqueta: "Contactos del formulario", valor: "23" },
          { etiqueta: "Ventas con mail", valor: "41" },
          { etiqueta: "Conversaciones de WhatsApp", valor: "12" },
        ],
      },
      pasos: [
        { titulo: "Juntar a cada persona una sola vez", resultado: "Lucía escribió por WhatsApp y compró: es la misma clienta." },
        { titulo: "Agregar los nuevos", resultado: "2 clientes nuevos en tu lista." },
        { titulo: "Actualizar los datos", resultado: "A Lucía se le sumó una compra y su teléfono." },
      ],
    },
    detalleDemo: "Lista de clientes al día: 2 clientes nuevos y 1 cliente actualizado. En total, 58 clientes.",
  },
  {
    slug: "reserva-turnos",
    area: "atencion",
    icono: "calendario",
    titulo: "Reserva de turnos",
    beneficio: "Tus clientes reservan solos y el turno queda en tu calendario.",
    cuando: "Alguien reserva un turno en tu página de reservas",
    entonces: [
      "Solo ve los horarios libres: según tu horario, tu planilla de turnos y tu Google Calendar",
      "El turno se anota en tu planilla de turnos y en tu Google Calendar",
      "Le llega la confirmación al cliente, y a vos el aviso",
    ],
    herramientas: ["formulario", "sheets", "calendar", "gmail"],
    rubros: ["servicios"],
    usaHerramientas: ["sheets", "gmail"],
    requiereGoogle: true,
    plantillaN8n: "reserva-turnos.json",
    campos: [
      {
        id: "planillaTurnos",
        tipo: "planilla",
        etiqueta: "Planilla de turnos",
        ayuda:
          "Ahí se anota cada turno. Es la misma que usa «Recordatorio de turnos»: si también la activás, el día anterior le llega un recordatorio a cada cliente. Para liberar un horario, poné «Cancelado» en «Estado».",
        placeholder: "https://docs.google.com/spreadsheets/d/…",
        requerido: true,
        modelo: {
          archivo: "turnos.csv",
          columnas: ["Fecha", "Hora", "Cliente", "Mail", "Teléfono", "Servicio", "Estado", "Comentario"],
        },
      },
      {
        id: "servicios",
        tipo: "textoLargo",
        etiqueta: "Servicios que se pueden reservar",
        ayuda: "Uno por renglón. Si lo dejás vacío, el cliente reserva un turno sin elegir servicio.",
        placeholder: "Corte de pelo\nColor\nPeinado",
        requerido: false,
      },
      {
        id: "dias",
        tipo: "opcion",
        etiqueta: "Días que atendés",
        requerido: true,
        porDefecto: "lv",
        opciones: [
          { valor: "lv", etiqueta: "De lunes a viernes" },
          { valor: "ls", etiqueta: "De lunes a sábado" },
          { valor: "ms", etiqueta: "De martes a sábado" },
          { valor: "todos", etiqueta: "Todos los días" },
        ],
      },
      {
        id: "desde",
        tipo: "hora",
        etiqueta: "Desde",
        ayuda: "El primer turno del día (hora de Argentina).",
        requerido: true,
        porDefecto: "09:00",
      },
      {
        id: "hasta",
        tipo: "hora",
        etiqueta: "Hasta",
        ayuda: "A esta hora tiene que terminar el último turno.",
        requerido: true,
        porDefecto: "18:00",
      },
      {
        id: "duracion",
        tipo: "numero",
        etiqueta: "Duración de cada turno (minutos)",
        requerido: true,
        porDefecto: 30,
        min: 10,
        max: 240,
      },
      {
        id: "anticipacion",
        tipo: "numero",
        etiqueta: "Horas de anticipación para reservar",
        ayuda: "Por ejemplo, con 2 nadie puede reservar un turno que empieza dentro de menos de 2 horas.",
        requerido: true,
        porDefecto: 2,
        min: 0,
        max: 72,
      },
      {
        id: "diasAdelante",
        tipo: "numero",
        etiqueta: "Hasta cuántos días para adelante",
        requerido: true,
        porDefecto: 30,
        min: 1,
        max: 90,
      },
      {
        id: "emailAviso",
        tipo: "emails",
        etiqueta: "Mails que reciben el aviso de cada turno",
        placeholder: "turnos@tuempresa.com",
        requerido: true,
      },
      {
        id: "asunto",
        tipo: "texto",
        etiqueta: "Asunto de la confirmación",
        requerido: true,
        variables: ["cliente", "fecha", "hora", "servicio", "empresa"],
        porDefecto: "Tu turno quedó reservado: {fecha} a las {hora}",
      },
      {
        id: "texto",
        tipo: "textoLargo",
        etiqueta: "Confirmación para el cliente",
        requerido: true,
        variables: ["cliente", "fecha", "hora", "servicio", "empresa"],
        porDefecto:
          "Hola {cliente}:\n\nTu turno quedó reservado para el {fecha} a las {hora} ({servicio}).\n\nSi no podés venir, avisanos respondiendo este mail así le damos el lugar a otra persona.\n\n¡Te esperamos!\n{empresa}",
      },
    ],
    prueba: {
      evento: {
        titulo: "Un cliente reservó un turno",
        descripcion: "Eligió un horario libre en tu página de reservas.",
        datos: [
          { etiqueta: "Cliente", valor: "Ana López" },
          { etiqueta: "Mail", valor: "ana.lopez@ejemplo.com" },
          { etiqueta: "Servicio", valor: "Corte de pelo" },
          { etiqueta: "Turno", valor: "Jueves 30/10 a las 10:30" },
        ],
      },
      pasos: [
        {
          titulo: "Revisar que el horario esté libre",
          resultado: "El jueves a las 10:30 está libre en tu planilla y en tu calendario.",
        },
        {
          titulo: "Anotar el turno",
          resultado: "Se agregó en tu planilla de turnos y en tu Google Calendar.",
        },
        {
          titulo: "Mandar la confirmación",
          resultado: "Le llegó «Tu turno quedó reservado» a ana.lopez@ejemplo.com.",
        },
        { titulo: "Avisarte", resultado: "Te llegó el aviso del turno nuevo." },
      ],
    },
    detalleDemo:
      "Turno reservado: Ana López, jueves 30/10 a las 10:30 (Corte de pelo). Anotado en tu planilla y en tu calendario.",
  },
];

/** Las que todavía no se pueden activar (con «Avisarme»). Hoy no hay ninguna. */
export const proximamente: ProximamenteCatalogo[] = [];
